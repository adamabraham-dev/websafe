/**
 * will handle POST /api/analyse
 * accepts a domain name
 * checks supabase chache first to see if already stored
 * calls Api if needed
 * will fall back to asking for a manual text input
 */

const crypto = require('crypto')
const supabase = require('../db/supabase')
const { queryTosdr } = require('../services/tosdr')
const { analyseWithGemini, getIndustryAndInsights } = require('../services/gemini')
const { calculateRiskScore } = require('../services/scoring')
const { getAlternatives, INDUSTRY_OVERRIDES } = require('../services/alternatives')

function mergeInsights(categories, insights) {
  if (!insights) return categories
  const updated = {}
  for (const key of Object.keys(categories)) {
    updated[key] = insights[key] ? { ...categories[key], insight: insights[key] } : categories[key]
  }
  return updated
}

async function analyseRoute(req, res) {
  const { domain, policyText, domainName } = req.body
  if (!domain) {
    return res.status(400).json({ error: 'Domain is required' })
  }

  let analysisKey
  let displayName

  if (domain === 'manual-input' && policyText) {
    if (domainName?.trim()) {
      analysisKey = domainName.trim().toLowerCase()
    } else {
      const hash = crypto.createHash('sha256').update(policyText).digest('hex').slice(0, 12)
      analysisKey = `manual-${hash}`
    }
    displayName = domainName?.trim() || 'Manual Analysis'
  } else {
    analysisKey = domain.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase().trim()
    displayName = analysisKey
  }

  try {
    const { data: cached, error: cacheError } = await supabase
      .from('analyses')
      .select('*')
      .eq('domain', analysisKey)
      .single()

    if (cached && !cacheError) {
      let cachedIndustry = INDUSTRY_OVERRIDES[analysisKey] ?? cached.industry
      const hasInsights = Object.values(cached.categories || {}).some(cat => cat.insight)
      const needsIndustry = !INDUSTRY_OVERRIDES[analysisKey] && (!cachedIndustry || cachedIndustry === 'general')

      console.log(`[cache] ${analysisKey} hasInsights=${hasInsights} needsIndustry=${needsIndustry}`)

      const alternatives = await getAlternatives(cachedIndustry, cached.risk_score, analysisKey)
      res.json({ ...cached, industry: cachedIndustry, fromCache: true, alternatives })

      // Enrich in the background only if something is missing
      if ((needsIndustry || !hasInsights) && cached.clauses?.length) {
        getIndustryAndInsights(analysisKey, cached.clauses)
          .then(combined => {
            if (!combined) return
            const updatedIndustry = (needsIndustry && combined.industry && combined.industry !== 'general')
              ? combined.industry : cachedIndustry
            const updatedCategories = !hasInsights
              ? mergeInsights(cached.categories, combined.insights) : cached.categories
            return supabase.from('analyses')
              .update({ categories: updatedCategories, industry: updatedIndustry })
              .eq('domain', analysisKey)
          })
          .catch(err => console.error(`[cache] async enrich failed for ${analysisKey}:`, err.message))
      }
      return
    }

    // Query ToS;DR
    const tosdrData = await queryTosdr(analysisKey)

    if (!tosdrData) {
      if (!policyText) {
        return res.json({
          domain: analysisKey,
          requiresManualInput: true,
          message: 'This domain was not found in ToS;DR. Please paste the privacy policy text for analysis.'
        })
      }

      // Manual input path — Gemini analyses the raw policy text
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Analysing pasted policies needs a Gemini API key. Add GEMINI_API_KEY to backend/.env and restart.' })
      }
      const geminiData = await analyseWithGemini(policyText, analysisKey)
      if (!geminiData || !geminiData.clauses) {
        return res.status(503).json({ error: 'Analysis service temporarily unavailable. Please try again in a moment.' })
      }

      const combined = await getIndustryAndInsights(analysisKey, geminiData.clauses).catch(() => null)
      const industry = INDUSTRY_OVERRIDES[analysisKey] ?? combined?.industry ?? 'general'
      const scoring = calculateRiskScore(geminiData.clauses, industry)
      scoring.categories = mergeInsights(scoring.categories, combined?.insights)

      const result = {
        domain: analysisKey,
        requiresManualInput: false,
        name: displayName,
        riskScore: scoring.riskScore,
        riskLevel: scoring.riskLevel,
        industry,
        categories: scoring.categories,
        clauses: geminiData.clauses,
        tosdrGrade: null,
        tosdrScore: null,
        source: 'gemini',
        analysedAt: new Date().toISOString()
      }

      await supabase.from('analyses').insert({
        domain: analysisKey,
        risk_score: result.riskScore,
        risk_level: result.riskLevel,
        industry: result.industry,
        categories: result.categories,
        clauses: result.clauses,
        tosdr_grade: null,
        tosdr_score: null,
        source: result.source,
        analysed_at: result.analysedAt
      })

      const alternatives = await getAlternatives(result.industry, result.riskScore, analysisKey)
      return res.json({ ...result, fromCache: false, alternatives })
    }

    // ToS;DR path
    const combined = await getIndustryAndInsights(analysisKey, tosdrData.clauses).catch(() => null)
    const industry = INDUSTRY_OVERRIDES[analysisKey] ?? combined?.industry ?? 'general'
    const scoring = calculateRiskScore(tosdrData.clauses, industry)
    scoring.categories = mergeInsights(scoring.categories, combined?.insights)

    const result = {
      domain: analysisKey,
      requiresManualInput: false,
      name: displayName,
      riskScore: scoring.riskScore,
      riskLevel: scoring.riskLevel,
      industry,
      categories: scoring.categories,
      clauses: tosdrData.clauses,
      tosdrGrade: tosdrData.tosdrGrade,
      tosdrScore: tosdrData.tosdrScore,
      source: 'tosdr',
      analysedAt: new Date().toISOString()
    }

    await supabase.from('analyses').insert({
      domain: analysisKey,
      risk_score: result.riskScore,
      risk_level: result.riskLevel,
      industry: result.industry,
      categories: result.categories,
      clauses: result.clauses,
      tosdr_grade: result.tosdrGrade,
      tosdr_score: result.tosdrScore,
      source: result.source,
      analysed_at: result.analysedAt
    })

    const alternatives = await getAlternatives(result.industry, result.riskScore, analysisKey)
    return res.json({ ...result, fromCache: false, alternatives })

  } catch (error) {
    console.error('Analysis failed:', error.message)
    return res.status(500).json({ error: 'Analysis failed. Please try again.' })
  }
}

module.exports = { analyseRoute }
