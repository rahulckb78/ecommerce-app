# Playwright App UI regression suite (Playwright, headed)

Real-browser regression tests for Playwright App. Run them before merging any change.

## One-time setup

```bash
cd e2e
npm install
npx playwright install chromium
cp .env.e2e.example .env.e2e     # then set E2E_DATABASE_URL to a DEDICATED test database
```

The test database is **wiped and re-seeded on every run**. It must not be the app's own database:
the runner compares it against the app's `.env` files and refuses to start if they match, and it refuses
to wipe a non-empty database it has never used before (override once with `E2E_CLAIM_DB=1`).

## Run

```bash
cd e2e && npm test                       # whole suite, headed Chromium
npm test -- tests/cart.spec.ts           # one file
npm test -- -g "places an order"         # tests whose title matches
E2E_SLOWMO=300 npm test                  # slow motion to watch it
npm run report                           # open the HTML report (traces, screenshots, videos of failures)
```

From the app root (Node apps): `npm run test:e2e`.

Each run: checks the test DB is not the app DB, checks the port (`e2e.config.json` → `port`, or `E2E_PORT`) is free,
wipes the test DB, runs the build/migrate/seed steps against it, starts the app with the test DB URL, then runs the
tests in one headed Chromium window, one test at a time.

## Files

| Path | What |
|---|---|
| `e2e.config.json` | How to build, migrate, seed and start this app; which env var holds the DB URL; users table for the isolation check |
| `support/config.mjs`, `support/db.mjs`, `support/start-app.mjs`, `playwright.config.ts` | Generic harness (upgradeable from the skill with `--update-harness`) |
| `support/app.ts` | App-specific helpers: test users, sign-up/sign-in, common flows |
| `tests/00-isolation.spec.ts` | Runs first; proves the app writes to the test DB |
| `tests/*.spec.ts` | Regression tests |

## When a test fails

1. Open `npm run report`, click the failed test, open its trace.
2. Decide: **app bug** (fix the app) or **intended behaviour change** (update the test in the same PR, and say so).
3. Never add retries, `waitForTimeout`, or loosen assertions to make a failure go away.
