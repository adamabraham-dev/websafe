/**
 * Database and login provider.
 *
 * - SUPABASE_URL set in backend/.env  -> uses that Supabase project
 * - SUPABASE_URL not set              -> uses a local file (backend/data/websafe.json)
 *
 * Both expose the same methods, so the routes don't need to know which is in use.
 */
const url = process.env.SUPABASE_URL

if (url) {
  const { createClient } = require('@supabase/supabase-js')

  const supabase = createClient(url, process.env.SUPABASE_KEY)

  function createUserClient(authorizationHeader) {
    return createClient(
      url,
      process.env.SUPABASE_ANON_KEY,
      { global: { headers: { Authorization: authorizationHeader } } }
    )
  }

  module.exports = supabase
  module.exports.createUserClient = createUserClient
} else {
  const { createLocalDb } = require('./localDb')

  const local = createLocalDb()

  module.exports = local
  // Local routes already filter by the signed-in user's id, so one client is enough.
  module.exports.createUserClient = () => local
}
