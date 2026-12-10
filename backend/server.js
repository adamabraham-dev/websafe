/**
 * This is the entry point for the backend
 * Initialises express, and mounts all API routes
 */
const express = require('express')
const cors = require('cors')
require('dotenv').config()
const supabase = require('./src/db/supabase')
const { queryTosdr } = require('./src/services/tosdr')
const { analyseRoute } = require('./src/routes/analyse')
const { rateRoute, streamLeaderboard, getLeaderboard, getUserRatings, checkRatingRoute } = require('./src/routes/rate')
const { registerRoute, loginRoute } = require('./src/routes/auth')
const { verifyAuth } = require('./src/middleware/verifyAuth')
const app = express()
app.use(cors())
app.use(express.json())
/**
 * health endpoint, main use is to verify that the server is running and our database is reachable
 */
app.get('/health', async (req, res) => {
  try {
    const { error } = await supabase
      .from('analyses')
      .select('count')
      .limit(1)

    res.json({
      status: 'ok',
      project: 'WebSafe',
      database: error ? 'disconnected' : 'connected',
      timestamp: new Date().toISOString()
    })
  } catch (err) {
    res.json({  //this allows the server to still run ok if supabase is unreachable so that the server is not flagged
      status: 'ok',
      project: 'WebSafe',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    })
  }
})
/**
 * api/analyse endpoint which is what accepts a domain name that will be used to query tosdr api and then gemini as a fall back once i implement this step.
 */
app.post('/api/analyse', analyseRoute)
/**
 * auth endpoints — registration and login are public by design so users can
 * obtain a session token before any authenticated action is required
 */
app.post('/api/auth/register', registerRoute)
app.post('/api/auth/login', loginRoute)
/**
 * this is the post method that will take a trust rating that user will input (e.g 1-5),
 * this will be saved to supabase and then trigger a SSE broadcast to all clients to update leaderboard
 */
app.post('/api/rate', verifyAuth, rateRoute)
/**
 * get endpoint for the real time leaderboard, 
 * will keep the connection open and will give updates whenever new rating is submitted
 */
app.get('/api/ratings/check', verifyAuth, checkRatingRoute)
app.get('/api/ratings', verifyAuth, getUserRatings)
app.get('/api/leaderboard/stream', streamLeaderboard)
/**
 * get endpoint for the leaderboard snapshot
 */
app.get('/api/leaderboard', getLeaderboard)
/**
 * just a temporary endpoint for now, I was using to test initial integration of tosdr 
 * returns raw data 
 * needs to be removed before deployment!!
 */
/**
 * returns the 10 most recently analysed domains
 * useful for the frontend homepage to show recent searches
 */
app.get('/api/recent', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('analyses')
      .select('domain, risk_score, risk_level, source, analysed_at')
      .order('analysed_at', { ascending: false })
      .limit(10)

    if (error) {
      console.error('Failed to fetch recent analyses:', error.message)
      return res.status(500).json({ error: 'Failed to fetch recent analyses' })
    }

    return res.json({ recent: data })
  } catch (err) {
    console.error('Recent endpoint failed:', err.message)
    return res.status(500).json({ error: 'Failed to fetch recent analyses' })
  }
})
if (process.env.NODE_ENV !== 'production') {
  app.get('/api/test-tosdr/:domain', async (req, res) => {
    const result = await queryTosdr(req.params.domain)
    res.json(result)
  })
}

const PORT = process.env.PORT || 3001
// HOST is optional. When it isn't set, the server listens on every network interface (needed by Docker).
app.listen(PORT, process.env.HOST, (err) => {
  if (err) {
    console.error(`Could not start the backend on port ${PORT}: ${err.message}`)
    process.exit(1)
  }
  console.log(`WebSafe backend running on port ${PORT}`)
  console.log(`  Database: ${supabase.isLocal ? 'local file' : 'Supabase'}`)
  console.log(`  Gemini:   ${process.env.GEMINI_API_KEY ? 'on' : 'off (no GEMINI_API_KEY in backend/.env)'}`)
})