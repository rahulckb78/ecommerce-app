// Home page catalog: listing, category filter, search, stock badges.
import { expect, test } from '@playwright/test'
import { CATEGORIES, P, SEEDED_PRODUCT_COUNT, productCard } from '../support/app'

test.describe('catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Playwright App' })).toBeVisible()
  })

  const productHeadings = (page) => page.locator('main').getByRole('heading', { level: 2 })

  test('lists every seeded product with price', async ({ page }) => {
    await expect(productHeadings(page)).toHaveCount(SEEDED_PRODUCT_COUNT)
    await expect(productCard(page, P.headphones.name)).toContainText(P.headphones.price)
    await expect(productCard(page, P.speaker.name)).toContainText(P.speaker.price)
    await expect(productCard(page, P.mouse.name)).toContainText(P.mouse.price)
  })

  test('shows one filter pill per category plus All', async ({ page }) => {
    for (const c of CATEGORIES) await expect(page.getByRole('button', { name: c, exact: true })).toBeVisible()
  })

  test('category filter narrows the grid and All restores it', async ({ page }) => {
    await page.getByRole('button', { name: 'Audio', exact: true }).click()
    await expect(productHeadings(page)).toHaveText([P.headphones.name, P.speaker.name, P.earbuds.name])
    await page.getByRole('button', { name: 'All', exact: true }).click()
    await expect(productHeadings(page)).toHaveCount(SEEDED_PRODUCT_COUNT)
  })

  test('search is case-insensitive and combines with the category filter', async ({ page }) => {
    const search = page.getByLabel('Search products')
    await search.fill('MOUSE')
    await expect(productHeadings(page)).toHaveText([P.mouse.name])

    await search.fill('s')
    await page.getByRole('button', { name: 'Wearables', exact: true }).click()
    await expect(productHeadings(page)).toHaveText([P.watch.name])
  })

  test('search with no match shows the empty state', async ({ page }) => {
    await page.getByLabel('Search products').fill('no-such-gadget-xyz')
    await expect(page.getByText('No products match your search.')).toBeVisible()
    await expect(productHeadings(page)).toHaveCount(0)
  })

  test('stock badges: out of stock, low stock, and none when plentiful', async ({ page }) => {
    await expect(productCard(page, P.bulb.name)).toContainText('Out of stock')
    await expect(productCard(page, P.band.name)).toContainText(`Only ${P.band.stock} left`)
    await expect(productCard(page, P.headphones.name)).not.toContainText(/Out of stock|left/)
  })
})
