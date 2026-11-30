import { createAuthClient } from 'better-auth/react'

// No baseURL: requests go to the page's own origin (/api/auth), which Vite proxies in dev
// and Express serves in production.
export const authClient = createAuthClient()
export const { useSession, signIn, signUp, signOut } = authClient
