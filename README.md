# Playwright App (playwrigt-app)

Electronics shop: catalog, cart, checkout, order history, email/password sign-in.
React 19 + Vite SPA, Express 5 API, Neon Postgres (`pg`), Better Auth. One Render web service serves the API and the built SPA.

## Env vars (`.env`, never committed; see `.env.example`)
- `DATABASE_URL`: Neon connection string (live DB)
- `BETTER_AUTH_SECRET`: random 32-byte base64
- `BETTER_AUTH_URL`, `CLIENT_URL`: origin of the API / UI (same URL in production)
- `PORT`: default 3001

## Commands
```bash
npm run dev       # Vite :5173 (proxies /api -> :3001) + Express :3001
npm run migrate   # Better Auth tables, then server/schema.sql
npm run seed      # upsert catalog; resets stock
npm run smoke     # API checks against a running server (BASE_URL=<url> CLIENT_URL=<url> for deployed)
npm run build && npm run lint
```

Order prices, totals and stock are enforced server-side in one transaction (`server/routes/orders.js`).

## Deploy
Render blueprint `render.yaml`, autodeploy from `main`. `DATABASE_URL` and `BETTER_AUTH_SECRET` are set in Render only.
