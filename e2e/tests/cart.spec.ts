// Cart: add, merge, quantity changes, subtotal math, remove, persistence, caps.
import { expect, test } from '@playwright/test'
import { P, addToCart, cartNavLink } from '../support/app'

test.describe('cart', () => {
  test('starts empty', async ({ page }) => {
    await page.goto('/cart')
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
    await expect(cartNavLink(page)).toHaveText('Cart')
  })

  test('adding an item updates the navbar count and the cart line', async ({ page }) => {
    await addToCart(page, P.earbuds.id, 2)
    await expect(cartNavLink(page)).toHaveText('Cart (2)')
    await page.getByRole('link', { name: 'View cart' }).click()
    await expect(page).toHaveURL('/cart')

    const line = page.getByRole('listitem').filter({ hasText: P.earbuds.name })
    await expect(line).toContainText(`${P.earbuds.price} each`)
    await expect(line).toContainText('$158.00')
    await expect(page.getByText('Subtotal:')).toContainText('$158.00')
  })

  test('adding the same product twice merges into one line', async ({ page }) => {
    await addToCart(page, P.speaker.id, 1)
    await addToCart(page, P.speaker.id, 2)
    await expect(cartNavLink(page)).toHaveText('Cart (3)')
    await page.goto('/cart')
    await expect(page.getByRole('listitem').filter({ hasText: P.speaker.name })).toHaveCount(1)
    await expect(page.getByLabel(`Quantity for ${P.speaker.name}`)).toHaveValue('3')
  })

  test('quantity cannot exceed 20 even across repeated adds', async ({ page }) => {
    await addToCart(page, P.cable.id, 20)
    await addToCart(page, P.cable.id, 5)
    await expect(cartNavLink(page)).toHaveText('Cart (20)')
  })

  test('changing quantity and removing lines recalculates the subtotal', async ({ page }) => {
    await addToCart(page, P.keyboard.id, 1)
    await addToCart(page, P.mouse.id, 1)
    await page.goto('/cart')
    await expect(page.getByText('Subtotal:')).toContainText('$138.99')

    await page.getByLabel(`Quantity for ${P.mouse.name}`).selectOption('3')
    await expect(page.getByText('Subtotal:')).toContainText('$218.97') // 99 + 3 * 39.99
    await expect(cartNavLink(page)).toHaveText('Cart (4)')

    await page.getByRole('listitem').filter({ hasText: P.keyboard.name }).getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByText('Subtotal:')).toContainText('$119.97')

    await page.getByRole('listitem').filter({ hasText: P.mouse.name }).getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
  })

  test('cart survives a page reload', async ({ page }) => {
    await addToCart(page, P.webcam.id, 2)
    await page.goto('/cart')
    await page.reload()
    await expect(page.getByLabel(`Quantity for ${P.webcam.name}`)).toHaveValue('2')
    await expect(cartNavLink(page)).toHaveText('Cart (2)')
  })
})
