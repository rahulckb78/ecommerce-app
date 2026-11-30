// Playwright's webServer command. Every run:
//   guard (test DB != app DB) -> port free? -> wipe test DB -> build/migrate/seed -> start app
// All steps and the app get the TEST database URL in the app's own DB variable, so the app's .env
// value is shadowed (dotenv / python-dotenv do not override real environment variables).
import { spawn } from 'node:child_process'
import net from 'node:net'
import { resolve } from 'node:path'
import { expand, loadE2EConfig } from './config.mjs'
import { assertSafeTestDb, resetTestDb } from './db.mjs'

const log = (...a) => console.log('[e2e]', ...a)
const cfg = loadE2EConfig()
const testUrl = process.env.E2E_DATABASE_URL

function fail(msg) {
  console.error(`\n[e2e] ${msg}\n`)
  process.exit(1)
}

function portFree(port) {
  return new Promise((res) => {
    const srv = net.createServer()
    srv.once('error', () => res(false))
    srv.once('listening', () => srv.close(() => res(true)))
    srv.listen(port, '0.0.0.0')
  })
}

function childEnv() {
  const env = { ...process.env }
  for (const [k, v] of Object.entries(cfg.env || {})) env[k] = expand(v, cfg)
  env[cfg.db?.appEnvVar || 'DATABASE_URL'] = testUrl
  return env
}

function run(step) {
  return new Promise((res, rej) => {
    log(`step "${step.name}": ${step.cmd}`)
    const p = spawn(expand(step.cmd, cfg), {
      cwd: resolve(cfg.appDir, expand(step.cwd || '.', cfg)),
      env: childEnv(),
      shell: true,
      stdio: 'inherit',
    })
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`step "${step.name}" exited with ${code}`))))
  })
}

try {
  const { checked } = assertSafeTestDb(testUrl, cfg)
  log(`test DB is distinct from app DB (checked: ${checked.join(', ') || 'no app env files found'})`)
} catch (err) {
  fail(err.message)
}

if (!(await portFree(cfg.port))) {
  fail(`Port ${cfg.port} is already in use. Another process may be connected to a different database, so it will not be reused. ` +
    'Stop it, or run with E2E_PORT=<free port>.')
}

try {
  await resetTestDb(testUrl, { log })
  for (const step of cfg.steps || []) await run(step)
} catch (err) {
  fail(err.message)
}

log(`starting app on ${cfg.baseURL}: ${cfg.start.cmd}`)
// `exec` so the shell is replaced by the app and SIGTERM reaches the server itself.
const app = spawn(`exec ${expand(cfg.start.cmd, cfg)}`, {
  cwd: resolve(cfg.appDir, expand(cfg.start.cwd || '.', cfg)),
  env: childEnv(),
  shell: true,
  stdio: 'inherit',
  detached: false,
})
const stop = () => app.kill('SIGTERM')
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
app.on('exit', (code) => process.exit(code ?? 0))
