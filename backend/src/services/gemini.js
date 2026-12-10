/**
 * Gemini API service for analysing privacy policy text
 * Used as a fallback when a domain isn't covered by ToS;DR
 * Takes raw policy text pasted by the user and returns structured
 * clause data in the same format as tosdr.js so scoring works identically
 */
const axios = require('axios')

// gemini-2.5-flash was retired on 1 December 2026; this is Google's named replacement
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// Serial queue — one Gemini HTTP call at a time, 5 s gap between calls
let _queue = Promise.resolve()
let _lastCallMs = 0
let _cooldownUntil = 0
const MIN_CALL_GAP_MS = 5000

function enqueueCall(fn) {
  const result = _queue.then(async () => {
    if (Date.now() < _cooldownUntil) { console.log('[gemini] queue blocked by cooldown, remaining:', Math.ceil((_cooldownUntil - Date.now()) / 1000), 's'); throw new Error('cooldown') }
    const gap = MIN_CALL_GAP_MS - (Date.now() - _lastCallMs)
    if (gap > 0) await sleep(gap)
    _lastCallMs = Date.now()
    return fn()
  }).catch(err => {
    const status = err.response?.status
    if (status === 429) {
      _cooldownUntil = Date.now() + 10000
      console.warn('Gemini 429 — queue paused for 10 s')
    } else if (status === 503) {
      _cooldownUntil = Date.now() + 10000
      console.warn('Gemini 503 — queue paused for 10 s')
    }
    throw err
  })
  _queue = result.catch(() => {})
  return result
}

async function analyseWithGemini(policyText, domain) {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY not set')
    return null
  }

  const prompt = `Analyse the following privacy policy and extract important clauses.

You MUST return at least one clause for EACH of these five categories:
- dataSharing: how the company collects, retains, and shares personal data
- thirdParties: external ad networks, trackers, or analytics tools receiving user data
- userRights: user control over their data — access, deletion, correction, opt-out
- transparency: clarity and fairness of the policy language and change notifications
- security: data protection measures and breach handling

For each clause return a JSON object with exactly these fields:
- title: short title for the clause (max 10 words)
- summary: plain English explanation of what this means for the user (1-2 sentences)
- category: one of exactly: "dataSharing", "thirdParties", "userRights", "transparency", "security"
- classification: one of exactly: "good", "neutral", "bad", "critical"
- riskLevel: one of exactly: "high", "medium", "low"
- riskReason: brief explanation of why this is risky or not (1 sentence)

Risk level definitions:
- high: actively harmful e.g. sharing/selling data to ad networks, denying deletion rights, no security guarantees, policy changes without notice, sharing with law enforcement without a warrant requirement, very long or indefinite data retention
- medium: common but concerning e.g. sharing with analytics providers, collecting more data than necessary, vague opt-out mechanisms, moderate retention periods
- low: genuinely user-friendly e.g. explicit encryption mentioned, clear right to deletion honoured promptly, minimal data collection, transparent opt-out

Return ONLY a valid JSON array of 10-12 clause objects. No markdown, no explanation, no backticks. Just the raw JSON array.

Privacy policy text:
${policyText.slice(0, 12000)}`

  if (prompt.length > 50000) {
    console.warn(`[gemini] analyseWithGemini prompt too large (${prompt.length} chars) — skipping`)
    return null
  }

  return enqueueCall(async () => {
    try {
      const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 8192 }
      }
      console.log(`[gemini] analyseWithGemini prompt length: ${prompt.length} chars`)
      const response = await axios.post(`${GEMINI_API_URL}?key=${process.env.GEMINI_API_KEY}`, body, { timeout: 30000 })

      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!rawText) {
        console.error('Gemini returned empty response')
        return null
      }

      const cleaned = rawText.replace(/```json|```/g, '').trim()
      const clauses = JSON.parse(cleaned)

      if (!Array.isArray(clauses) || clauses.length === 0) {
        console.error('Gemini response was not a valid clause array')
        return null
      }

      const validCategories = ['dataSharing', 'thirdParties', 'userRights', 'transparency', 'security']
      const validClassifications = ['good', 'neutral', 'bad', 'critical']
      const validRiskLevels = ['high', 'medium', 'low']

      const sanitised = clauses
        .filter(c => c.title && c.summary && c.category && c.classification && c.riskLevel)
        .map(c => ({
          source: 'gemini',
          title: c.title,
          summary: c.summary,
          category: validCategories.includes(c.category) ? c.category : 'dataSharing',
          classification: validClassifications.includes(c.classification) ? c.classification : 'neutral',
          riskLevel: validRiskLevels.includes(c.riskLevel) ? c.riskLevel : 'medium',
          riskReason: c.riskReason || c.summary
        }))

      return {
        name: domain,
        tosdrGrade: null,
        tosdrScore: null,
        clauses: sanitised
      }

    } catch (error) {
      console.error('Gemini analysis failed:', error.message)
      console.error('Response data:', JSON.stringify(error.response?.data))
      if (error.response?.status) throw error  // let enqueueCall set _cooldownUntil on 429/503
      return null
    }
  })
}

const VALID_INDUSTRIES = ['general', 'social', 'finance', 'email', 'messaging', 'search', 'healthcare', 'ecommerce', 'productivity', 'retail']
const INSIGHT_KEYS = ['dataSharing', 'thirdParties', 'userRights', 'transparency', 'security']

/**
 * Single Gemini call that returns both the industry classification and
 * site-specific one-sentence descriptions for all 5 categories.
 * Replaces the old separate detectIndustry + generateCategoryInsights calls.
 * @param {string} domain
 * @param {Array} clauses
 * @returns {{ industry: string, insights: Object|null }|null}
 */
async function getIndustryAndInsights(domain, clauses) {
  if (!process.env.GEMINI_API_KEY) return null

  const clauseLines = INSIGHT_KEYS.map(key => {
    const relevant = clauses.filter(c => c.category === key).slice(0, 2)
    const evidence = relevant.map(c => c.riskReason || c.summary).join(' ')
    return `${key}: ${evidence || 'No clauses found.'}`
  }).join('\n')

  const prompt = `Analyse privacy policy data for ${domain} and do two things:
1. Classify the domain industry (pick one: ${VALID_INDUSTRIES.join(', ')})
2. Write a 20-30 word sentence for each category explaining the specific risk for ${domain}

Policy evidence:
${clauseLines}

Return ONLY this JSON, no markdown, no extra text:
{"industry":"<industry>","insights":{"dataSharing":"<sentence>","thirdParties":"<sentence>","userRights":"<sentence>","transparency":"<sentence>","security":"<sentence>"}}`

  return enqueueCall(async () => {
    try {
      const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 2048 }
      }
      const response = await axios.post(`${GEMINI_API_URL}?key=${process.env.GEMINI_API_KEY}`, body, { timeout: 20000 })

      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!rawText) return null

      const cleaned = rawText.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      const industry = VALID_INDUSTRIES.includes(parsed.industry) ? parsed.industry : 'general'
      const insights = parsed.insights && INSIGHT_KEYS.every(k => typeof parsed.insights[k] === 'string')
        ? parsed.insights
        : null

      console.log(`[gemini] ${domain} -> industry=${industry} insights=${insights ? 'ok' : 'missing'}`)
      return { industry, insights }
    } catch (error) {
      console.error(`getIndustryAndInsights failed for ${domain}:`, error.message)
      if (error.response?.status) throw error  // let enqueueCall set _cooldownUntil on 429/503
      return null
    }
  })
}

module.exports = { analyseWithGemini, getIndustryAndInsights }
