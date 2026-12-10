/**
 * Starts WebSafe on this computer: installs packages if needed, runs the
 * backend and frontend together, then opens the site in the browser.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const backend = path.join(root, 'backend')
const frontend = path.join(root, 'frontend')
const vite = path.join(frontend, 'node_modules', 'vite', 'bin', 'vite.js')

const [major, minor] = process.versions.node.split('.').map(Number)
const nodeIsSupported = (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22
if (!nodeIsSupported) {
  console.error(`WebSafe needs Node.js 22.12 or newer, and this computer has ${process.version}.`)
  console.error('Install the LTS version from https://nodejs.org, then try again.')
  process.exit(1)
}

function install(folder, check) {
  if (existsSync(check)) return
  console.log(`\nInstalling packages for ${path.basename(folder)} (first run only)...\n`)
  const result = spawnSync('npm install', { cwd: folder, stdio: 'inherit', shell: true })
  if (result.status !== 0 || !existsSync(check)) {
    console.error(`\nInstalling packages for ${path.basename(folder)} failed. The error is above.`)
    process.exit(1)
  }
}

install(backend, path.join(backend, 'node_modules', 'express'))
install(frontend, vite)

const children = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  children.forEach(child => child.kill())
  process.exitCode = code
}

function start(name, args, cwd, env = {}) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } })
  child.on('error', err => {
    console.error(`Could not start the ${name}: ${err.message}`)
    stop(1)
  })
  child.on('exit', code => {
    if (stopping) return
    console.error(`\nThe ${name} stopped, so WebSafe is closing. If it says the port is in use, WebSafe may already be running.`)
    stop(code || 1)
  })
  children.push(child)
}

console.log('\nStarting WebSafe at http://localhost:5173  (press Ctrl+C to stop)\n')
start('backend', ['server.js'], backend, { HOST: '127.0.0.1', PORT: '3001' })
start('frontend', [vite, '--open'], frontend)

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
