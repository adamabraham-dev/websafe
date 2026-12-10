/**
 * Rating + leaderboard streaming endpoints
 *
 * Provides:
 * - POST /api/rate      : record a user trust rating (1-5) for a domain
 * - GET  /api/leaderboard/stream : Server-Sent Events (SSE) stream of leaderboard updates
 */

const supabase = require('../db/supabase')
const { createUserClient } = require('../db/supabase')

const sseClients = new Map()
let nextClientId = 1

function cleanDomain(domain) {
  return domain
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
    .toLowerCase()
    .trim()
}

function sendSSE(res, event, data) {
  res.write(`event: ${event}\n`)
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}

async function getLeaderboardData() {
  const { data, error } = await supabase
    .from('ratings')
    .select('domain, rating')

  if (error) {
    console.error('Failed to fetch leaderboard:', error.message)
    return []
  }

  const stats = data.reduce((acc, row) => {
    const domain = cleanDomain(row.domain)
    const rating = Number(row.rating)
    if (Number.isNaN(rating)) return acc

    const existing = acc.get(domain) || { domain, sum: 0, count: 0 }
    existing.sum += rating
    existing.count += 1
    acc.set(domain, existing)
    return acc
  }, new Map())

  const leaderboard = Array.from(stats.values())
    .map(({ domain, sum, count }) => ({
      domain,
      averageRating: Math.round((sum / count) * 100) / 100,
      ratingCount: count
    }))
    .sort((a, b) => b.averageRating - a.averageRating)

  return leaderboard
}

function broadcastLeaderboard(leaderboard) {
  for (const [, res] of sseClients) {
    sendSSE(res, 'leaderboard', leaderboard)
  }
}

async function rateRoute(req, res) {
  try {
    const { domain, rating } = req.body

    if (!domain || rating == null) {
      return res.status(400).json({ error: 'Domain and rating are required' })
    }

    const clean = cleanDomain(domain)
    const numericRating = Number(rating)

    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Rating must be a number between 1 and 5' })
    }

    const userSupabase = createUserClient(req.headers.authorization)
    const { error } = await userSupabase.from('ratings').upsert(
      { domain: clean, rating: numericRating, user_id: req.user.id },
      { onConflict: 'user_id,domain' }
    )

    if (error) {
      console.error('Failed to insert rating:', error.message)
      return res.status(500).json({ error: 'Failed to record rating' })
    }

    const leaderboard = await getLeaderboardData()
    broadcastLeaderboard(leaderboard)

    return res.json({ success: true, leaderboard })
  } catch (err) {
    console.error('rateRoute error:', err.message)
    return res.status(500).json({ error: 'Internal server error' })
  }
}

async function streamLeaderboard(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  })

  const clientId = nextClientId++
  sseClients.set(clientId, res)

  // send initial leaderboard snapshot
  const leaderboard = await getLeaderboardData()
  sendSSE(res, 'leaderboard', leaderboard)

  req.on('close', () => {
    sseClients.delete(clientId)
  })
}
async function getLeaderboard(req, res) {
  const leaderboard = await getLeaderboardData()
  return res.json({ leaderboard })
}

/**
 * GET /api/ratings
 *
 * Auth is required because ratings are scoped to the requesting user —
 * returning another user's rating history would be a privacy violation.
 * req.user is guaranteed to exist here because verifyAuth runs first.
 */
async function getUserRatings(req, res) {
  const userSupabase = createUserClient(req.headers.authorization)
  const { data, error } = await userSupabase
    .from('ratings')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Failed to fetch user ratings:', error.message)
    return res.status(500).json({ error: 'Failed to fetch ratings' })
  }

  return res.json({ ratings: data ?? [] })
}

async function checkRatingRoute(req, res) {
  const domain = cleanDomain(req.query.domain || '')
  if (!domain) {
    return res.status(400).json({ error: 'Domain query parameter is required' })
  }

  const userSupabase = createUserClient(req.headers.authorization)
  const { data, error } = await userSupabase
    .from('ratings')
    .select('rating')
    .eq('user_id', req.user.id)
    .eq('domain', domain)
    .maybeSingle()

  if (error) {
    console.error('Failed to check rating:', error.message)
    return res.status(500).json({ error: 'Failed to check rating' })
  }

  return res.json({ exists: !!data, previousRating: data?.rating ?? null })
}

module.exports = { rateRoute, streamLeaderboard, getLeaderboard, getUserRatings, checkRatingRoute }
