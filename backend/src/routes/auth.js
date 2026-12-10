/**
 * Email/password authentication routes backed by Supabase Auth.
 * Supabase handles credential storage and hashing — we never touch raw passwords.
 */
const supabase = require('../db/supabase')

/**
 * POST /api/auth/register
 *
 * Supabase signUp is used rather than inserting directly into auth.users because
 * it enforces password policy, triggers confirmation emails, and keeps user
 * management inside Supabase's auth layer where RLS policies expect it.
 */
async function registerRoute(req, res) {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' })
  }

  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) {
    return res.status(400).json({ error: error.message })
  }

  return res.status(201).json({ user: data.user })
}

/**
 * POST /api/auth/login
 *
 * Returns the full Supabase session object so the client can store
 * access_token and send it as a Bearer token on authenticated requests.
 * refresh_token is included so the client can renew without re-prompting
 * for credentials.
 */
async function loginRoute(req, res) {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' })
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return res.status(401).json({ error: error.message })
  }

  return res.json({ session: data.session, user: data.user })
}

module.exports = { registerRoute, loginRoute }
