// Product detail page, unknown products and unknown routes.
import { expect, test } from '@playwright/test'
import { P, productCard } from '../support/app'

test.describe('product detail', () => {
  test('opens from the catalog card and shows full details', async ({ page }) => {
    await page.goto('/')
    await productCard(page, P.headphones.name).click()
    await expect(page).toHaveURL(`/product/${P.headphones.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(P.headphones.name)
    await expect(page.getByText(P.headphones.price, { exact: true })).toBeVisible()
    await expect(page.getByText('active noise cancelling')).toBeVisible()
    await expect(page.getByText('Audio', { exact: true })).toBeVisible()
  })

  test('quantity choices are capped at 20 per order', async ({ page }) => {
    await page.goto(`/product/${P.headphones.id}`) // stock 40
    await expect(page.getByLabel('Quantity').locator('option')).toHaveCount(20)
  })

  test('quantity choices are capped at the remaining stock', async ({ page }) => {
    await page.goto(`/product/${P.band.id}`) // stock 8
    await expect(page.getByLabel('Quantity').locator('option')).toHaveCount(P.band.stock)
  })

  test('out-of-stock product cannot be added to the cart', async ({ page }) => {
    await page.goto(`/product/${P.bulb.id}`)
    await expect(page.getByText('Out of stock', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add to cart' })).toHaveCount(0)
  })

  test('back button returns to the previous page', async ({ page }) => {
    await page.goto('/')
    await productCard(page, P.ssd.name).click()
    await page.getByRole('button', { name: '← Back' }).click()
    await expect(page).toHaveURL('/')
  })

  test('unknown product id shows "Product not found"', async ({ page }) => {
    await page.goto('/product/does-not-exist')
    await expect(page.getByText('Product not found')).toBeVisible()
  })

  test('unknown route shows the not-found page', async ({ page }) => {
    await page.goto('/definitely/not/a/page')
    await expect(page.getByText('Page not found.')).toBeVisible()
  })
})
