/**
 * Bearer-token authentication middleware for protected Express routes.
 */
const supabase = require('../db/supabase')

/**
 * verifyAuth — extracts and validates the JWT from the Authorization header.
 *
 * supabase.auth.getUser() is called with the raw token rather than decoding
 * the JWT locally because Supabase can revoke sessions server-side; a locally
 * valid signature is not enough to confirm the session is still active.
 *
 * On success, req.user is populated so downstream handlers can read the
 * authenticated user's id and metadata without re-fetching.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
async function verifyAuth(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' })
  }

  const token = authHeader.slice(7)

  const { data: { user }, error } = await supabase.auth.getUser(token)

  if (error || !user) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  req.user = user
  next()
}

module.exports = { verifyAuth }
