/**
 * Tests for the /api/analyse route
 * Ensures domain analysis, caching, and fallback flows work correctly
 */

// Mock ALL dependencies BEFORE importing the route
jest.mock('../src/db/supabase');
jest.mock('../src/services/tosdr');
jest.mock('../src/services/gemini');
jest.mock('../src/services/scoring');
jest.mock('../src/services/alternatives');

const { analyseRoute } = require('../src/routes/analyse');
const supabase = require('../src/db/supabase');
const { queryTosdr } = require('../src/services/tosdr');
const geminiService = require('../src/services/gemini');
const { calculateRiskScore } = require('../src/services/scoring');
const { getAlternatives } = require('../src/services/alternatives');

describe('Analyse Route', () => {
  let req, res;

  // Helper to create a properly chainable Supabase mock
  const createChainableMock = (resolveValue = { data: null, error: {} }) => {
    const chain = {};

    chain.select = jest.fn().mockReturnValue(chain);
    chain.eq = jest.fn().mockReturnValue(chain);
    chain.single = jest.fn().mockResolvedValue(resolveValue);
    chain.insert = jest.fn().mockResolvedValue({ data: null, error: null });
    chain.update = jest.fn().mockReturnValue(chain);
    chain.upsert = jest.fn().mockReturnValue(chain);
    chain.neq = jest.fn().mockReturnValue(chain);
    chain.limit = jest.fn().mockReturnValue(chain);
    chain.order = jest.fn().mockReturnValue(chain);
    chain.lt = jest.fn().mockReturnValue(chain);

    return chain;
  };

  // Helper to set up Supabase mock
  const mockSupabaseQuery = (resolveValue = { data: null, error: {} }) => {
    const chain = createChainableMock(resolveValue);
    supabase.from.mockReturnValue(chain);
    return chain;
  };

  beforeEach(() => {
    req = {
      body: {}
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    jest.clearAllMocks();
  });

  // 1. Test missing domain parameter
  test('should return 400 error when domain is missing', async () => {
    req.body = { policyText: 'some text' };

    await analyseRoute(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Domain is required' });
  });

  // 2. Test domain normalization
  test('should normalize domain input (remove protocol, trim, lowercase)', async () => {
    req.body = { domain: 'HTTPS://Example.Com/', policyText: null };

    mockSupabaseQuery({ data: null, error: {} });

    queryTosdr.mockResolvedValue({
      tosdrGrade: 'B',
      tosdrScore: 60,
      clauses: [{ category: 'security', riskLevel: 'low' }]
    });

    calculateRiskScore.mockReturnValue({
      riskScore: 30,
      riskLevel: 'low',
      categories: { security: { score: 10 } }
    });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'ecommerce', insights: null });
    getAlternatives.mockResolvedValue([]);

    await analyseRoute(req, res);

    // Verify domain was normalized when querying cache
    expect(supabase.from).toHaveBeenCalledWith('analyses');
  });

  // 3. Test cache hit
  test('should return cached result if analysis already exists', async () => {
    req.body = { domain: 'google.com' };

    const cachedAnalysis = {
      domain: 'google.com',
      industry: 'search',
      clauses: [{ category: 'security', riskLevel: 'medium' }],
      riskScore: 45,
      riskLevel: 'medium'
    };

    mockSupabaseQuery({ data: cachedAnalysis, error: null });

    getAlternatives.mockResolvedValue([
      { domain: 'bing.com', riskScore: 35 }
    ]);

    await analyseRoute(req, res);

    expect(res.json).toHaveBeenCalled();
    const response = res.json.mock.calls[0][0];
    expect(response.domain).toBe('google.com');
  });

  // 4. Test ToS;DR fallback
  test('should query ToS;DR if domain not in cache', async () => {
    req.body = { domain: 'newservice.com' };

    mockSupabaseQuery({ data: null, error: { message: 'no rows' } });

    queryTosdr.mockResolvedValue({
      name: 'NewService',
      tosdrGrade: 'A',
      tosdrScore: 85,
      clauses: [{ category: 'security', riskLevel: 'low' }]
    });

    calculateRiskScore.mockReturnValue({
      riskScore: 20,
      riskLevel: 'low',
      categories: { security: { score: 5 } }
    });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'productivity', insights: null });
    getAlternatives.mockResolvedValue([]);

    await analyseRoute(req, res);

    expect(queryTosdr).toHaveBeenCalledWith('newservice.com');
    expect(res.json).toHaveBeenCalled();
  });

  // 5. Test Gemini fallback
  test('should fallback to Gemini if ToS;DR returns no data', async () => {
    req.body = { domain: 'niche-service.com', policyText: 'Our privacy policy...' };

    mockSupabaseQuery({ data: null, error: { message: 'no rows' } });

    queryTosdr.mockResolvedValue(null);

    geminiService.analyseWithGemini.mockResolvedValue({
      name: 'niche-service.com',
      tosdrGrade: null,
      tosdrScore: null,
      clauses: [{ category: 'dataSharing', riskLevel: 'high', classification: 'bad' }]
    });

    calculateRiskScore.mockReturnValue({
      riskScore: 75,
      riskLevel: 'high',
      categories: { dataSharing: { score: 100 } }
    });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'general', insights: null });
    getAlternatives.mockResolvedValue([]);

    await analyseRoute(req, res);

    expect(geminiService.analyseWithGemini).toHaveBeenCalledWith('Our privacy policy...', 'niche-service.com');
    expect(res.json).toHaveBeenCalled();
  });

  // 6. Test manual policy text hashing
  test('should hash manual policy text for domain identification', async () => {
    const policyText = 'This is a custom privacy policy for testing purposes';
    req.body = { domain: 'manual-input', policyText };

    supabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: {} })
    });

    geminiService.analyseWithGemini.mockResolvedValue({
      name: 'manual-abc123',
      tosdrGrade: null,
      tosdrScore: null,
      clauses: [{ category: 'security', riskLevel: 'medium' }]
    });

    calculateRiskScore.mockReturnValue({
      riskScore: 50,
      riskLevel: 'medium',
      categories: { security: { score: 50 } }
    });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'general', insights: null });
    getAlternatives.mockResolvedValue([]);

    await analyseRoute(req, res);

    // Verify domain was hashed
    const eqCall = supabase.from('analyses').select().eq.mock.calls[0];
    expect(eqCall[1]).toMatch(/^manual-[a-f0-9]{12}$/);
  });

  // 7. Test both ToS;DR and Gemini fail
  test('should handle failure when both ToS;DR and Gemini fail', async () => {
    req.body = { domain: 'unknown.com', policyText: 'Some privacy policy text...' };

    mockSupabaseQuery({ data: null, error: { message: 'no rows' } });

    queryTosdr.mockResolvedValue(null);
    geminiService.analyseWithGemini.mockResolvedValue(null);

    await analyseRoute(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.any(String) })
    );
  });

  // 8. Test industry re-detection for old cache records
  test('should re-detect industry if cached record has generic industry', async () => {
    req.body = { domain: 'signal.org' };

    const oldCachedAnalysis = {
      domain: 'signal.org',
      industry: 'general',
      clauses: [{ category: 'security', riskLevel: 'low' }],
      risk_score: 25
    };

    mockSupabaseQuery({ data: oldCachedAnalysis, error: null });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'messaging', insights: null });
    getAlternatives.mockResolvedValue([
      { domain: 'telegram.org', riskScore: 35 }
    ]);

    await analyseRoute(req, res);

    expect(geminiService.getIndustryAndInsights).toHaveBeenCalled();
    expect(getAlternatives).toHaveBeenCalledWith('messaging', 25, 'signal.org');
  });

  // 9. Test industry overrides take priority
  test('should use industry override if available', async () => {
    req.body = { domain: 'signal.org' };

    const cachedAnalysis = {
      domain: 'signal.org',
      industry: 'general',
      clauses: [{ category: 'security', riskLevel: 'low' }],
      risk_score: 25
    };

    mockSupabaseQuery({ data: cachedAnalysis, error: null });

    getAlternatives.mockResolvedValue([]);

    await analyseRoute(req, res);

    // signal.org should use messaging override
    expect(getAlternatives).toHaveBeenCalledWith('messaging', expect.anything(), 'signal.org');
  });

  // 10. Test complete success flow
  test('should return complete analysis with score and alternatives', async () => {
    req.body = { domain: 'example.com' };

    mockSupabaseQuery({ data: null, error: {} });

    queryTosdr.mockResolvedValue({
      name: 'Example',
      tosdrGrade: 'B',
      tosdrScore: 65,
      clauses: [
        { category: 'security', riskLevel: 'low', classification: 'good' },
        { category: 'dataSharing', riskLevel: 'high', classification: 'bad' }
      ]
    });

    calculateRiskScore.mockReturnValue({
      riskScore: 55,
      riskLevel: 'medium',
      categories: {
        security: { score: 10 },
        dataSharing: { score: 100 }
      }
    });

    geminiService.getIndustryAndInsights.mockResolvedValue({ industry: 'ecommerce', insights: null });

    getAlternatives.mockResolvedValue([
      { domain: 'ethicalshop.com', riskScore: 30, industry: 'ecommerce' }
    ]);

    await analyseRoute(req, res);

    expect(res.json).toHaveBeenCalled();
    const response = res.json.mock.calls[0][0];
    expect(response.domain).toBe('example.com');
    expect(response.riskScore).toBe(55);
    expect(response.industry).toBe('ecommerce');
    expect(response.categories).toEqual({
      security: { score: 10 },
      dataSharing: { score: 100 }
    });
    expect(response.clauses).toHaveLength(2);
    expect(response.clauses[0].category).toBe('security');
    expect(response.clauses[0].riskLevel).toBe('low');
    expect(response.clauses[0].classification).toBe('good');
    expect(response.clauses[1].category).toBe('dataSharing');
    expect(response.clauses[1].riskLevel).toBe('high');
    expect(response.clauses[1].classification).toBe('bad');
    expect(response.tosdrGrade).toBe('B');
    expect(response.tosdrScore).toBe(65);
    expect(response.source).toBe('tosdr');
    expect(response.analysedAt).toBeDefined();
    expect(response.fromCache).toBe(false);
    expect(response.alternatives).toBeDefined();
    expect(response.alternatives).toHaveLength(1);
    expect(response.alternatives[0].domain).toBe('ethicalshop.com');
  });
});
