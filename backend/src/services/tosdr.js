/**
 * this queries the ToS;DR API and retrieves the privacy policy analysis for a given domain
 * First, we need to find the ID of the domain 
 * then use the ID to retrieve the clause data
 * then maps it to match our format
 */
const axios = require('axios')

/**
 * reduces an address to just its host, so different ways of typing it compare equal
 * e.g. "https://www.Box.com/login" -> "box.com"
 */
function toHost(address) {
  return String(address)
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#:].*$/, '')
    .replace(/^www\./, '')
}

/**
 * ToS;DR's search is fuzzy: searching box.com also returns Dropbox, Runbox and others.
 * this only accepts a service that really is the one searched for, otherwise returns null.
 *
 * - a domain must be one of the service's own addresses
 * - a plain word with no dot (e.g. "facebook") must be the service's exact name
 */
function findService(services, query) {
  const host = toHost(query)
  const matches = services.filter(service => host.includes('.')
    ? (service.urls || []).some(url => toHost(url) === host)
    : service.name?.trim().toLowerCase() === host)

  return matches.find(s => s.is_comprehensively_reviewed) || matches[0] || null //manually verified reviews are preferred
}

async function queryTosdr(domain) {
  try {
 
    const searchResponse = await axios.get(
      `https://api.tosdr.org/search/v4/?query=${toHost(domain)}`,  //uses the domain name to query
      { timeout: 8000 }
    )

    const services = searchResponse.data?.parameters?.services
    if (!services || services.length === 0) return null

    const service = findService(services, domain)
    if (!service) return null

   
    const serviceResponse = await axios.get(
      `https://api.tosdr.org/service/v2?id=${service.id}`,
      { timeout: 8000 }
    )

    const details = serviceResponse.data?.parameters
    if (!details) return null


    const clauses = (details.points || [])
      .filter(point => point.status === 'approved')
      .map(point => ({
        source: 'tosdr',
        title: point.title,
        summary: point.case?.description || point.title,
        category: mapCategory(point.case?.topic_id),
        classification: point.case?.classification,
        riskLevel: classificationToRisk(point.case?.classification),
        riskReason: point.case?.description || ''
      }))

    return {
      name: service.name,
      tosdrGrade: service.rating?.letter || null,
      tosdrScore: details.rating?.score || null,
      clauses
    }

  } catch (error) {
    console.error('ToS;DR query failed:', error.message) //catch the error but dont throw it so it can fall back to gemini
    return null
  }
}

/**
 * the numbers are the tos;dr topic IDs i.e 25 = cookies,
 * I have chosen these mapping on what I think each of them fits into our categories
 */
function mapCategory(topicId) {
  const map = {
    25: 'thirdParties',   // Cookies
    27: 'userRights',     // Ownership of content
    28: 'transparency',   // Legal basis
    30: 'userRights',     // Content licence
    31: 'security',       // Security practices
    32: 'transparency',   // Warranties and liability
    34: 'userRights',     // User data rights (GDPR-related)
    36: 'transparency',   // Policy updates and history
    38: 'transparency',   // Last updated date
    41: 'dataSharing',    // Data collection practices
    44: 'userRights',     // GDPR compliance
    45: 'userRights',     // Account termination
    46: 'transparency',   // Policy review frequency
    47: 'userRights',     // Service changes
    48: 'thirdParties',   // Third party involvement
    52: 'userRights',     // User conduct rules
    57: 'dataSharing',    // Advertising and tracking
  }
  return map[topicId] || 'dataSharing'
}
/**
 * this translates the Tos;DR classification into one of our 3 tiers
 */
function classificationToRisk(classification) {
  const map = {
    'bad': 'high',
    'blocker': 'high',
    'neutral': 'medium',
    'good': 'low',
  }
  return map[classification] || 'medium'
}

module.exports = { queryTosdr }