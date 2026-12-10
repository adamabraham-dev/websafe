/**
 * Tests for the scoring logic in scoring.js, 
 * Ensuring that industry-specific adjustments and fallback mechanisms work as intended.
 */
const { calculateRiskScore } = require('../src/services/scoring');

describe('Scoring Logic', () => {
// 1. Test the "Risk by Default" Philosophy
  test('should return a baseline score of 50 for empty input', () => {
    const result = calculateRiskScore([], 'general');
    // Code defaults empty categories to 50
    expect(result.riskScore).toBe(50);
    expect(result.riskLevel).toBe('medium');
  });

// 2. Test Industry-Specific Weighting (Intelligence)
  test('should weight security higher in healthcare than general', () => {
    const securityIssue = [{ category: 'security', riskLevel: 'high' }];
    
    const general = calculateRiskScore(securityIssue, 'general');
    const healthcare = calculateRiskScore(securityIssue, 'healthcare');
    
    // Healthcare security weight (0.30) > General security weight (0.10)
    expect(healthcare.riskScore).toBeGreaterThan(general.riskScore);
    expect(healthcare.categories.security.score).toBe(100);
  });

// 3. Test Mathematical Averaging (Accuracy)
  test('should correctly average multiple clauses in a single category', () => {
    const clauses = [
      { category: 'dataSharing', riskLevel: 'high' }, // 100
      { category: 'dataSharing', riskLevel: 'low' }   // 20
    ];
    
    const result = calculateRiskScore(clauses, 'general');
    
    // (100 + 20) / 2 = 60
    expect(result.categories.dataSharing.score).toBe(60);
  });

  // 4. Test Robustness/Defensive Coding (Crash-proofing)
  test('should gracefully ignore unknown categories from AI/API', () => {
    const clauses = [
      { category: 'security', riskLevel: 'high' },
      { category: 'fakeCategory', riskLevel: 'high' } // Should be skipped
    ];
    
    const result = calculateRiskScore(clauses, 'general');
    
    // Ensure "fakeCategory" didn't break the object or change weights
    expect(result.categories).not.toHaveProperty('fakeCategory');
    expect(result.riskScore).toBeDefined();
  });
});