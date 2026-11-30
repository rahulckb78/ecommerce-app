// Playwright App-specific helpers: test users, auth shortcuts, and the seeded catalog the tests rely on.
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export type TestUser = { name: string; email: string; password: string }

/** Seed facts from server/data/products.js that tests assert against. Update together with the seed. */
export const P = {
  headphones: { id: 'p-headphones-anc', name: 'Aurora ANC Headphones', price: '$149.00' },
  earbuds: { id: 'p-earbuds', name: 'Pulse True Wireless Earbuds', price: '$79.00' },
  speaker: { id: 'p-speaker', name: 'Boomer Mini Speaker', price: '$49.50' },
  keyboard: { id: 'p-keyboard', name: 'Tactile 75 Mechanical Keyboard', price: '$99.00' },
  mouse: { id: 'p-mouse', name: 'Glide Wireless Mouse', price: '$39.99' },
  monitor: { id: 'p-monitor', name: 'Vista 27" 4K Monitor', price: '$329.00', stock: 18 },
  ssd: { id: 'p-ssd', name: 'Swift 1TB Portable SSD', price: '$89.00' },
  cable: { id: 'p-cable', name: 'Braided USB-C Cable 2m', price: '$12.99' },
  watch: { id: 'p-watch', name: 'Orbit Fitness Watch', price: '$129.00', stock: 30 },
  band: { id: 'p-band', name: 'Flex Activity Band', price: '$44.00', stock: 8 },
  webcam: { id: 'p-webcam', name: 'ClearView 1080p Webcam', price: '$59.00' },
  bulb: { id: 'p-bulb', name: 'Lumen Smart Bulb 4-Pack', price: '$28.00', stock: 0 },
} as const
export const SEEDED_PRODUCT_COUNT = 14
export const CATEGORIES = ['All', 'Accessories', 'Audio', 'Computing', 'Smart Home', 'Wearables']

export function newUser(tag = 'user'): TestUser {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  return { name: `E2E ${tag} ${id}`, email: `e2e+${tag}-${id}@example.com`, password: 'e2e-Password-123' }
}

/**
 * Better Auth email sign-up through the API. With page.request the session cookie lands in the
 * page's browser context, so the page is signed in afterwards.
 */
export async function signUpViaApi(request: APIRequestContext, baseURL: string, user = newUser()) {
  const res = await request.post('/api/auth/sign-up/email', { data: user, headers: { Origin: baseURL } })
  expect(res.ok(), `sign-up failed: ${res.status()} ${await res.text()}`).toBeTruthy()
  return user
}

/** Place an order through the API as whoever owns `request`'s cookies (used to simulate another shopper). */
export async function placeOrderViaApi(request: APIRequestContext, items: { productId: string; quantity: number }[]) {
  const res = await request.post('/api/orders', {
    data: { items, shippingName: 'Other Shopper', shippingAddress: '1 Elsewhere Road' },
  })
  expect(res.status(), await res.text()).toBe(201)
}

export async function signInViaUi(page: Page, user: TestUser) {
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

export async function signUpViaUi(page: Page, user: TestUser) {
  await page.getByLabel('Full name').fill(user.name)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign up' }).click()
}

/** Product card on the home grid, located by its heading. */
export const productCard = (page: Page, name: string) =>
  page.getByRole('link').filter({ has: page.getByRole('heading', { name, exact: true }) })

/** Open a product page and add `qty` to the cart through the real UI. */
export async function addToCart(page: Page, productId: string, qty = 1) {
  await page.goto(`/product/${productId}`)
  await page.getByLabel('Quantity').selectOption(String(qty))
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByRole('status')).toContainText('Added to your cart.')
}

export const cartNavLink = (page: Page) => page.getByRole('navigation').getByRole('link', { name: /^Cart/ })
