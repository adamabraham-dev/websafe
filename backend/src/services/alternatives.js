// Overrides apply only to seeded privacy-friendly domains.
// General user analyses always go through detectIndustry.
/**
 * Privacy alternative recommendation service.
 * Queries the analyses cache rather than calling any external API — results
 * are only as good as what has already been seeded, which is intentional:
 * we never recommend a domain we haven't scored ourselves.
 */
const supabase = require('../db/supabase')

/**
 * Hardcoded industry labels for domains where Gemini detection is unreliable.
 * Gemini struggles with niche TLDs and brand names that don't map obviously to
 * an industry (e.g. 'signal.org' looks like a generic org, not a messenger).
 * Overrides take priority over both the initial detection and the fallback retry.
 */
/**
 * Groups of domains owned by the same parent company.
 * Recommending instagram.com as an alternative to facebook.com would be
 * misleading — the user would still be sharing data with Meta.
 */
const SAME_COMPANY = [
  ['facebook.com', 'instagram.com', 'whatsapp.com', 'threads.net'],
  ['google.com', 'youtube.com', 'gmail.com'],
]

const INDUSTRY_OVERRIDES = {
  'signal.org': 'messaging',
  'telegram.org': 'messaging',
  'wire.com': 'messaging',
  'proton.me': 'email',
  'tutanota.com': 'email',
  'fastmail.com': 'email',
  'ecosia.org': 'search',
  'notion.so': 'productivity',
  'basecamp.com': 'productivity',
  'airtable.com': 'productivity',
  'n26.com': 'finance',
  'wise.com': 'finance',
  'etsy.com': 'ecommerce',
  'bandcamp.com': 'ecommerce',
  'patreon.com': 'ecommerce',
  'nhs.uk': 'healthcare',
  'zocdoc.com': 'healthcare',
  'mastodon.social': 'social'
}

/**
 * getAlternatives — finds lower-risk domains in the same industry.
 *
 * Industry scoping is intentional: recommending a search engine as an
 * alternative to a social network would be meaningless to the user.
 * Strict less-than on risk_score avoids recommending the domain itself
 * or exact ties that aren't genuinely better.
 *
 * @param {string} industry  - industry label from the scored result
 * @param {number} riskScore - the current domain's risk score (0-100)
 * @param {string} domain    - current domain to exclude from results
 * @returns {Promise<Array>} up to 3 rows, ordered by risk_score ascending; [] on any failure
 */
async function getAlternatives(industry, riskScore, domain) {
  if (!industry || riskScore == null || !domain) return []

  try {
    const { data, error } = await supabase
      .from('analyses')
      .select('domain, risk_score, risk_level, industry, tosdr_grade')
      .eq('industry', industry)
      .lt('risk_score', riskScore)
      .neq('domain', domain)
      .order('risk_score', { ascending: true })
      .limit(3)

    if (error) {
      console.error('Failed to fetch alternatives:', error.message)
      return []
    }

    const group = SAME_COMPANY.find(g => g.includes(domain))
    const results = (data ?? []).filter(row => !group || !group.includes(row.domain))
    return results
  } catch (err) {
    console.error('Alternatives query failed:', err.message)
    return []
  }
}

module.exports = { getAlternatives, INDUSTRY_OVERRIDES }
