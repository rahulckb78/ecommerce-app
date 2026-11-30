// Runs first. Proves the app under test is writing to the TEST database (not the app's own DB)
// before any other test touches anything. If this fails, stop: do not "fix" it by loosening it.
import { expect, test } from '@playwright/test'
import { loadE2EConfig } from '../support/config.mjs'
import { MARKER_TABLE, testDbHasUser, withTestDb } from '../support/db.mjs'
import { newUser, signUpViaApi } from '../support/app'

const cfg = loadE2EConfig()

test('app under test writes to the dedicated test database', async ({ request, baseURL }) => {
  const marker = await withTestDb((db) => db.query(`SELECT 1 AS ok FROM ${MARKER_TABLE}`))
  expect(marker.length, 'marker table missing: the test DB was not prepared by this run').toBeGreaterThan(0)

  const user = await signUpViaApi(request, baseURL!, newUser('canary'))
  expect(
    await testDbHasUser(user.email, cfg),
    'the user created through the running app is NOT in the test DB, so the app is using another database',
  ).toBe(true)
})
