// Loads e2e/e2e.config.json (the per-app profile) and e2e/.env.e2e (the test DB URL).
// Zero dependencies so it can run before `npm install` finishes and from playwright.config.ts.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const E2E_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Minimal KEY=VALUE parser (supports quotes and # comments). */
export function parseEnvFile(path) {
  const out = {}
  if (!existsSync(path)) return out
  for (const raw of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    else v = v.replace(/\s+#.*$/, '')
    out[m[1]] = v
  }
  return out
}

/** e2e/.env.e2e values; real environment variables win, like dotenv. */
export function loadE2EEnv() {
  const fileVals = parseEnvFile(join(E2E_DIR, '.env.e2e'))
  for (const [k, v] of Object.entries(fileVals)) if (process.env[k] === undefined) process.env[k] = v
  return process.env
}

export function loadE2EConfig() {
  loadE2EEnv()
  const cfgPath = join(E2E_DIR, 'e2e.config.json')
  if (!existsSync(cfgPath)) throw new Error(`Missing ${cfgPath}. Run the skill's install script first.`)
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'))
  cfg.appDir = resolve(E2E_DIR, cfg.appDir || '..')
  cfg.port = Number(process.env.E2E_PORT || cfg.port || 3101)
  cfg.baseURL = `http://localhost:${cfg.port}`
  cfg.healthPath = cfg.healthPath || '/'
  return cfg
}

/** Replace {PORT}, {BASE_URL}, {APP_DIR}, {E2E_DIR} in a string. */
export function expand(str, cfg) {
  return String(str)
    .replaceAll('{PORT}', String(cfg.port))
    .replaceAll('{BASE_URL}', cfg.baseURL)
    .replaceAll('{APP_DIR}', cfg.appDir)
    .replaceAll('{E2E_DIR}', E2E_DIR)
}
