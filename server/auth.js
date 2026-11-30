import 'dotenv/config'
import { betterAuth } from 'better-auth'
import { pool } from './db.js'

// Better Auth owns the "user", "session", "account" and "verification" tables.
// They are created by server/migrate-auth.js (NOT schema.sql), so app tables that
// reference "user"(id) must be migrated after it.
export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [process.env.CLIENT_URL].filter(Boolean),
  emailAndPassword: {
    enabled: true,
  },
})
