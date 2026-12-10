/**
 * Local replacement for Supabase, so WebSafe runs without any server.
 *
 * Data is kept in a single JSON file. It covers only the parts of the
 * Supabase client that WebSafe uses: queries on the `analyses` and `ratings`
 * tables, and email/password accounts.
 *
 * Meant for running on one computer, not for hosting publicly.
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { promisify } = require('util')

const scrypt = promisify(crypto.scrypt)

const DEFAULT_FILE = path.join(__dirname, '..', '..', 'data', 'websafe.json')
const SESSION_MS = 7 * 24 * 60 * 60 * 1000
const MIN_PASSWORD_LENGTH = 6

// Columns that must be unique together, matching the Supabase tables
const UNIQUE = {
  analyses: ['domain'],
  ratings: ['user_id', 'domain']
}

const clone = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)))
const now = () => new Date().toISOString()
const hashToken = token => crypto.createHash('sha256').update(String(token)).digest('hex')
const emptyData = () => ({ analyses: [], ratings: [], users: [], sessions: [] })

/** Loads the data file, and writes it back after each change. */
class Store {
  constructor(file) {
    this.file = file
    this.data = emptyData()
    if (!fs.existsSync(file)) return
    try {
      this.data = { ...emptyData(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }
    } catch (err) {
      // Keep the unreadable file rather than overwriting it
      const backup = `${file}.unreadable-${Date.now()}`
      fs.renameSync(file, backup)
      console.error(`Could not read ${file} (${err.message}). Moved it to ${backup} and started a new one.`)
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    const json = JSON.stringify(this.data, null, 2)
    const temp = `${this.file}.tmp`
    try {
      // Write then rename, so a crash part-way can't leave a half-written file
      fs.writeFileSync(temp, json)
      fs.renameSync(temp, this.file)
    } catch {
      // Windows can refuse the rename while a virus scanner has the file open
      fs.writeFileSync(this.file, json)
    }
  }
}

/** Chainable query, e.g. db.from('ratings').select('*').eq('domain', 'x').limit(3) */
class Query {
  constructor(store, table) {
    this.store = store
    this.table = table
    this.action = 'select'
    this.columns = '*'
    this.filters = []
    this.sort = null
    this.max = null
    this.mode = 'many'
  }

  select(columns = '*') { this.columns = columns; return this }
  insert(rows) { this.action = 'insert'; this.payload = rows; return this }
  update(values) { this.action = 'update'; this.payload = values; return this }
  upsert(rows, options = {}) {
    this.action = 'upsert'
    this.payload = rows
    this.conflictKeys = options.onConflict?.split(',').map(key => key.trim())
    return this
  }

  eq(column, value) { this.filters.push(row => row[column] === value); return this }
  neq(column, value) { this.filters.push(row => row[column] != null && row[column] !== value); return this }
  lt(column, value) { this.filters.push(row => row[column] != null && row[column] < value); return this }
  order(column, { ascending = true } = {}) { this.sort = { column, ascending }; return this }
  limit(count) { this.max = count; return this }
  single() { this.mode = 'single'; return this }
  maybeSingle() { this.mode = 'maybeSingle'; return this }

  // Makes the query awaitable, like the Supabase client
  then(resolve, reject) {
    return Promise.resolve().then(() => this.run()).then(resolve, reject)
  }

  run() {
    const rows = this.store.data[this.table]
    if (!rows) return { data: null, error: { message: `Unknown table "${this.table}"` } }
    if (this.action === 'insert') return this.runInsert(rows)
    if (this.action === 'upsert') return this.runUpsert(rows)
    if (this.action === 'update') return this.runUpdate(rows)
    return this.runSelect(rows)
  }

  matches(rows) { return rows.filter(row => this.filters.every(test => test(row))) }

  findExisting(rows, candidate, keys) {
    return keys ? rows.find(row => keys.every(key => row[key] === candidate[key])) : undefined
  }

  newRow(values) { return { id: crypto.randomUUID(), created_at: now(), ...clone(values) } }

  runInsert(rows) {
    const incoming = [].concat(this.payload)
    for (const values of incoming) {
      if (this.findExisting(rows, values, UNIQUE[this.table])) {
        return { data: null, error: { code: '23505', message: `Duplicate row in ${this.table}` } }
      }
    }
    rows.push(...incoming.map(values => this.newRow(values)))
    this.store.save()
    return { data: null, error: null }
  }

  runUpsert(rows) {
    const keys = this.conflictKeys ?? UNIQUE[this.table]
    for (const values of [].concat(this.payload)) {
      const existing = this.findExisting(rows, values, keys)
      if (existing) Object.assign(existing, clone(values))
      else rows.push(this.newRow(values))
    }
    this.store.save()
    return { data: null, error: null }
  }

  runUpdate(rows) {
    this.matches(rows).forEach(row => Object.assign(row, clone(this.payload)))
    this.store.save()
    return { data: null, error: null }
  }

  runSelect(rows) {
    let found = this.matches(rows)
    if (this.columns === 'count') return { data: [{ count: found.length }], error: null }

    if (this.sort) {
      const { column, ascending } = this.sort
      const direction = ascending ? 1 : -1
      found = [...found].sort((a, b) =>
        a[column] === b[column] ? 0 : (a[column] > b[column] ? direction : -direction))
    }
    if (this.max != null) found = found.slice(0, this.max)

    const wanted = this.columns === '*' ? null : this.columns.split(',').map(column => column.trim())
    const data = found.map(row => clone(wanted
      ? Object.fromEntries(wanted.map(column => [column, row[column] ?? null]))
      : row))

    if (this.mode === 'many') return { data, error: null }
    if (data.length === 1) return { data: data[0], error: null }
    if (data.length === 0 && this.mode === 'maybeSingle') return { data: null, error: null }
    return { data: null, error: { code: 'PGRST116', message: `Expected one row, found ${data.length}` } }
  }
}

/** Email/password accounts. Passwords are salted and hashed, never stored as typed. */
function createAuth(store) {
  const publicUser = user => ({
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    email_confirmed_at: user.created_at // no confirmation emails locally
  })
  const normalise = email => String(email).trim().toLowerCase()
  const findUser = email => store.data.users.find(user => user.email === email)
  const failure = message => ({ data: { user: null, session: null }, error: { message } })

  return {
    async signUp({ email, password }) {
      const address = normalise(email)
      if (!/^\S+@\S+\.\S+$/.test(address)) return failure('Please enter a valid email address.')
      if (String(password).length < MIN_PASSWORD_LENGTH) {
        return failure(`Password should be at least ${MIN_PASSWORD_LENGTH} characters.`)
      }

      const salt = crypto.randomBytes(16).toString('hex')
      const hash = (await scrypt(String(password), salt, 64)).toString('hex')

      // Checked after hashing so two sign-ups at once can't both get through
      if (findUser(address)) return failure('User already registered')

      const user = { id: crypto.randomUUID(), email: address, created_at: now(), salt, hash }
      store.data.users.push(user)
      store.save()
      return { data: { user: publicUser(user), session: null }, error: null }
    },

    async signInWithPassword({ email, password }) {
      const user = findUser(normalise(email))
      if (!user) return failure('Invalid login credentials')

      const attempt = await scrypt(String(password), user.salt, 64)
      if (!crypto.timingSafeEqual(attempt, Buffer.from(user.hash, 'hex'))) {
        return failure('Invalid login credentials')
      }

      const token = crypto.randomBytes(32).toString('hex')
      const expiresAt = Date.now() + SESSION_MS
      store.data.sessions = store.data.sessions.filter(session => session.expiresAt > Date.now())
      store.data.sessions.push({ tokenHash: hashToken(token), userId: user.id, expiresAt })
      store.save()

      const details = publicUser(user)
      return {
        data: { user: details, session: { access_token: token, expires_at: Math.floor(expiresAt / 1000), user: details } },
        error: null
      }
    },

    async getUser(token) {
      const tokenHash = hashToken(token)
      const session = store.data.sessions.find(s => s.tokenHash === tokenHash && s.expiresAt > Date.now())
      const user = session && store.data.users.find(u => u.id === session.userId)
      return user ? { data: { user: publicUser(user) }, error: null } : failure('Invalid or expired token')
    }
  }
}

function createLocalDb(file = process.env.LOCAL_DB_FILE || DEFAULT_FILE) {
  const store = new Store(file)
  return {
    isLocal: true,
    from: table => new Query(store, table),
    auth: createAuth(store)
  }
}

module.exports = { createLocalDb }
