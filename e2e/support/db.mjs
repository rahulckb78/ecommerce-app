// Test-database safety guard, reset, and query helper (Postgres via `pg`, MySQL via `mysql2`).
//
// Safety model (the app's real database must never be touched):
//  1. E2E_DATABASE_URL is required and must not point at the same database as any URL in the
//     app's env files (db.appEnvFiles) or the current shell's app DB variable.
//  2. A database is wiped only if it is empty or already carries the marker table created by a
//     previous e2e run. Anything else needs an explicit, one-time E2E_CLAIM_DB=1.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { E2E_DIR, parseEnvFile } from './config.mjs'

const require = createRequire(join(E2E_DIR, 'package.json'))
export const MARKER_TABLE = 'e2e_test_db_marker'

export function engineOf(url) {
  const proto = new URL(url).protocol.replace(':', '')
  if (proto.startsWith('postgres')) return 'postgres'
  if (proto.startsWith('mysql')) return 'mysql'
  throw new Error(`Unsupported database URL scheme "${proto}" (expected postgres:// or mysql://)`)
}

/** A comparable identity for "which database is this": engine + host + port + db (+ TiDB user prefix). */
export function dbIdentity(url) {
  const u = new URL(url)
  const engine = engineOf(url)
  // Neon: the pooled endpoint "ep-x-pooler.region..." and direct "ep-x.region..." are the same database.
  const host = u.hostname.toLowerCase().replace(/-pooler(?=\.)/, '')
  const port = u.port || (engine === 'postgres' ? '5432' : '3306')
  const db = decodeURIComponent(u.pathname.replace(/^\//, '')) || (engine === 'postgres' ? 'postgres' : '')
  // TiDB Cloud serverless shares one gateway host between clusters; the "prefix." in the user names the cluster.
  const user = decodeURIComponent(u.username)
  const cluster = user.includes('.') ? user.split('.')[0] : ''
  return `${engine}://${host}:${port}/${db}${cluster ? `#${cluster}` : ''}`
}

export const isLocalHost = (url) => /^(localhost|127\.0\.0\.1|::1|\[::1\])$/i.test(new URL(url).hostname)

/** Throws unless testUrl is clearly a different database from every app DB URL we can find. */
export function assertSafeTestDb(testUrl, cfg) {
  if (!testUrl) {
    throw new Error(
      'E2E_DATABASE_URL is not set. Put a DEDICATED test database URL in e2e/.env.e2e ' +
        '(E2E_DATABASE_URL=...). Never use the application database.'
    )
  }
  try {
    new URL(testUrl)
  } catch {
    throw new Error('E2E_DATABASE_URL is not a valid URL.')
  }
  const varName = cfg.db?.appEnvVar || 'DATABASE_URL'
  const files = cfg.db?.appEnvFiles || ['.env']
  const appUrls = []
  for (const f of files) {
    const p = join(cfg.appDir, f)
    if (!existsSync(p)) continue
    const v = parseEnvFile(p)[varName]
    if (v) appUrls.push({ where: f, url: v })
  }
  if (process.env[varName] && process.env[varName] !== testUrl) appUrls.push({ where: `shell $${varName}`, url: process.env[varName] })

  const testId = dbIdentity(testUrl)
  for (const { where, url } of appUrls) {
    let appId
    try {
      appId = dbIdentity(url)
    } catch {
      continue
    }
    if (appId === testId) {
      throw new Error(
        `REFUSING TO RUN: E2E_DATABASE_URL points at the same database as ${varName} in ${where}. ` +
          'The e2e suite wipes its database. Create a separate database (e.g. a new Neon branch/project) for tests.'
      )
    }
  }
  return { testId, checked: appUrls.map((a) => a.where) }
}

function pgSsl(url) {
  return isLocalHost(url) ? false : { rejectUnauthorized: false }
}

async function withPg(url, fn) {
  const { default: pg } = await import(require.resolve('pg'))
  const client = new pg.Client({ connectionString: url, ssl: pgSsl(url) })
  await client.connect()
  try {
    return await fn({
      query: async (sql, params = []) => (await client.query(sql, params)).rows,
    })
  } finally {
    await client.end()
  }
}

async function withMysql(url, fn) {
  const mysql = await import(require.resolve('mysql2/promise'))
  const verify = (process.env.E2E_DB_SSL_VERIFY ?? process.env.DB_SSL_VERIFY ?? 'true') !== 'false'
  const conn = await (mysql.default ?? mysql).createConnection({
    uri: url,
    ssl: isLocalHost(url) ? undefined : { rejectUnauthorized: verify, minVersion: 'TLSv1.2' },
    multipleStatements: false,
  })
  try {
    return await fn({
      // Accept $1-style placeholders too, so specs can be written once.
      query: async (sql, params = []) => (await conn.query(sql.replace(/\$\d+/g, '?'), params))[0],
    })
  } finally {
    await conn.end()
  }
}

/** Run fn({ query }) against the TEST database only. */
export function withTestDb(fn, url = process.env.E2E_DATABASE_URL) {
  if (!url) throw new Error('E2E_DATABASE_URL is not set')
  return engineOf(url) === 'postgres' ? withPg(url, fn) : withMysql(url, fn)
}

async function listTables(db, engine) {
  if (engine === 'postgres') {
    const rows = await db.query(`SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public'`)
    return rows.map((r) => r.t)
  }
  const rows = await db.query('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()')
  return rows.map((r) => r.t ?? r.T ?? r.TABLE_NAME)
}

/** Wipe the test DB to an empty schema and stamp it with the marker table. */
export async function resetTestDb(url, { log = console.log } = {}) {
  const engine = engineOf(url)
  await withTestDb(async (db) => {
    const tables = await listTables(db, engine)
    const claimed = tables.includes(MARKER_TABLE)
    if (tables.length > 0 && !claimed && process.env.E2E_CLAIM_DB !== '1') {
      throw new Error(
        `REFUSING TO WIPE: the test database already has ${tables.length} table(s) ` +
          `(${tables.slice(0, 5).join(', ')}${tables.length > 5 ? ', ...' : ''}) and was never used by this e2e suite. ` +
          'If it really is a throwaway test database, run once with E2E_CLAIM_DB=1 to claim it.'
      )
    }
    log(`[e2e] resetting test database (${tables.length} table(s) dropped)`)
    if (engine === 'postgres') {
      try {
        await db.query('DROP SCHEMA public CASCADE')
        await db.query('CREATE SCHEMA public')
      } catch (err) {
        log(`[e2e] DROP SCHEMA not permitted (${err.message}); dropping tables one by one`)
        for (const t of await listTables(db, engine)) await db.query(`DROP TABLE IF EXISTS "${t.replaceAll('"', '""')}" CASCADE`)
      }
      await db.query(`CREATE TABLE ${MARKER_TABLE} (claimed_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
    } else {
      await db.query('SET FOREIGN_KEY_CHECKS = 0')
      for (const t of tables) await db.query(`DROP TABLE IF EXISTS \`${t.replaceAll('`', '``')}\``)
      await db.query('SET FOREIGN_KEY_CHECKS = 1')
      await db.query(`CREATE TABLE ${MARKER_TABLE} (claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`)
    }
    await db.query(engine === 'mysql' ? `INSERT INTO ${MARKER_TABLE} () VALUES ()` : `INSERT INTO ${MARKER_TABLE} DEFAULT VALUES`)
  }, url)
}

/** True if the test DB has a user row with this email (used by the isolation canary spec). */
export async function testDbHasUser(email, cfg) {
  const table = cfg.db?.usersTable
  const col = cfg.db?.emailColumn || 'email'
  if (!table) throw new Error('db.usersTable is not set in e2e.config.json')
  return withTestDb(async (db) => (await db.query(`SELECT 1 AS ok FROM ${table} WHERE ${col} = $1`, [email])).length > 0)
}
