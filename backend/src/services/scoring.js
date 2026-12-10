/**
 * Calculates a privacy risk score from 0-100 based on clause data
 * Works with clauses from either ToS;DR or Gemini (same format)
 * Higher score = higher risk
 * 
 * Categories scored:
 * - dataSharing:  how data is shared/sold to others
 * - thirdParties: third party involvement and tracking
 * - userRights:   user control over their data
 * - transparency: how clear and open the policy is
 * - security:     security practices
 * - retail: third parties weighted heavily due to payment processors and ad networks
 */

/**
 * Category weights by industry - general is the default
 * Values must add up to 1
 */
const INDUSTRY_WEIGHTS = {
  general: {
    dataSharing:  0.30,
    thirdParties: 0.25,
    userRights:   0.20,
    transparency: 0.15,
    security:     0.10
  },
  healthcare: {
    dataSharing:  0.25,
    thirdParties: 0.15,
    userRights:   0.20,
    transparency: 0.10,
    security:     0.30
  },
  finance: {
    dataSharing:  0.25,
    thirdParties: 0.15,
    userRights:   0.15,
    transparency: 0.15,
    security:     0.30
  },
  social: {
    dataSharing:  0.30,
    thirdParties: 0.30,
    userRights:   0.20,
    transparency: 0.10,
    security:     0.10
  },
  retail: {
  dataSharing:  0.25,
  thirdParties: 0.30,
  userRights:   0.15,
  transparency: 0.20,
  security:     0.10
}
}

/**
 * Maps clause riskLevel to a numeric score contribution
 */
const RISK_SCORES = {
  high:   100,
  medium:  50,
  low:     20
}

/**
 * Calculates percategory scores and a weighted overall risk score
 * @param {Array} clauses - array of clause objects with category and riskLevel
 * @param {string} industry - industry key for weight selection
 * @returns {Object} riskScore, riskLevel, categories breakdown
 */
function calculateRiskScore(clauses, industry = 'general') {
  const weights = INDUSTRY_WEIGHTS[industry] || INDUSTRY_WEIGHTS.general

  const categories = {
    dataSharing:  { score: 0, clauseCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 },
    thirdParties: { score: 0, clauseCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 },
    userRights:   { score: 0, clauseCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 },
    transparency: { score: 0, clauseCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 },
    security:     { score: 0, clauseCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 }
  }

  // accumulate scores per category
  for (const clause of clauses) {
    const cat = categories[clause.category]
    if (!cat) continue

    const score = RISK_SCORES[clause.riskLevel] ?? 50
    cat.clauseCount++
    cat.score += score

    if (clause.riskLevel === 'high')   cat.highCount++
    if (clause.riskLevel === 'medium') cat.mediumCount++
    if (clause.riskLevel === 'low')    cat.lowCount++
  }

  // average each category score 0-100
  for (const key of Object.keys(categories)) {
    const cat = categories[key]
    cat.score = cat.clauseCount > 0
      ? Math.round(cat.score / cat.clauseCount)
      : 50 // default to medium risk if no clauses in category
  }

  // weighted overall score
  const riskScore = Math.round(
    Object.keys(categories).reduce((total, key) => {
      return total + (categories[key].score * (weights[key] || 0))
    }, 0)
  )

  const riskLevel = scoreToLevel(riskScore)

  return {
    riskScore,
    riskLevel,
    categories
  }
}

/**
 * Converts a 0-100 score to a human readable risk level
 */
function scoreToLevel(score) {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

module.exports = { calculateRiskScore }