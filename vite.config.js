import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The browser only ever talks to Vite; /api (including /api/auth) is proxied to Express.
    // This keeps auth cookies same-origin in dev, so no CORS setup is needed.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
