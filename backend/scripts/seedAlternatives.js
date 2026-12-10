/**
 * One-shot seed script — populates the analyses cache with privacy-friendly
 * domains so the /api/analyse alternatives feature has data to draw from.
 *
 * Run with: node scripts/seedAlternatives.js
 * Requires the backend to be running on localhost:3001.
 * 1 s delay between requests to stay within Gemini's free-tier rate limits.
 *
 * --force flag: not yet implemented. To re-seed domains that are already cached,
 * POST /api/analyse would need to accept { domain, force: true } and skip the
 * Supabase cache lookup when that flag is present. Add that to analyse.js first,
 * then send { domain, force: true } here when process.argv.includes('--force').
 */
require('dotenv').config()
const axios = require('axios')

const BASE_URL = 'http://localhost:3001'

const DOMAINS = [
  // social
  'mastodon.social',
  'pixelfed.org',
  'diasporafoundation.org',
  // search
  'duckduckgo.com',
  'startpage.com',
  'ecosia.org',
  // email
  'proton.me',
  'tutanota.com',
  'fastmail.com',
  // messaging
  'signal.org',
  'wire.com',
  'telegram.org',
  // finance
  'monzo.com',
  'revolut.com',
  'n26.com',
  'wise.com',
  // productivity
  'notion.so',
  'basecamp.com',
  'airtable.com',
  // ecommerce
  'etsy.com',
  'bandcamp.com',
  'patreon.com',
  // healthcare
  'nhs.uk',
  'zocdoc.com',
  'ada.com'
]

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function seed() {
  console.log(`Seeding ${DOMAINS.length} domains against ${BASE_URL}/api/analyse\n`)

  for (const domain of DOMAINS) {
    try {
      const { data } = await axios.post(`${BASE_URL}/api/analyse`, { domain }, { timeout: 45000 })
      const score = data.riskScore ?? data.risk_score ?? '?'
      const industry = data.industry ?? '?'
      const source = data.fromCache ? 'cache' : data.source ?? '?'
      console.log(`✓  ${domain.padEnd(30)} risk: ${String(score).padStart(3)}  industry: ${industry.padEnd(12)} (${source})`)
    } catch (err) {
      const message = err.response?.data?.error ?? err.message
      console.error(`✗  ${domain.padEnd(30)} ${message}`)
    }

    await sleep(1000)
  }

  console.log('\nDone.')
}

seed()
