// Checkout and orders: the money path. Prices/stock are server-authoritative, so these tests
// check what the UI shows after the server has decided.
import { expect, test } from '@playwright/test'
import { P, addToCart, cartNavLink, newUser, placeOrderViaApi, productCard, signUpViaApi, signUpViaUi } from '../support/app'

test.describe('checkout', () => {
  test('guest is sent to sign up and comes back to checkout with the cart intact', async ({ page }) => {
    await addToCart(page, P.earbuds.id, 1)
    await page.goto('/cart')
    await page.getByRole('button', { name: 'Checkout' }).click()
    await expect(page).toHaveURL('/sign-in')

    await page.getByRole('link', { name: 'Create an account' }).click()
    await signUpViaUi(page, newUser('guest'))
    await expect(page).toHaveURL('/checkout')
    await expect(page.getByText(`1 × ${P.earbuds.name}`)).toBeVisible()
  })

  test('places an order: totals, confirmation, order history, cart cleared', async ({ page, baseURL }) => {
    const user = await signUpViaApi(page.request, baseURL!, newUser('buyer'))
    await addToCart(page, P.keyboard.id, 2)
    await addToCart(page, P.mouse.id, 1)
    await page.goto('/checkout')

    await expect(page.getByText(`2 × ${P.keyboard.name}`)).toContainText('$198.00')
    await expect(page.getByText(`1 × ${P.mouse.name}`)).toContainText('$39.99')
    await expect(page.getByText('Total:')).toContainText('$237.99')
    // Blank name falls back to the account name (shown as placeholder).
    await expect(page.getByLabel('Name for delivery')).toHaveAttribute('placeholder', user.name)
    await page.getByLabel('Delivery address').fill('42 Regression Street, Testville')
    await page.getByRole('button', { name: 'Place order' }).click()

    await expect(page).toHaveURL('/orders')
    await expect(page.getByRole('status')).toHaveText('Thanks! Your order has been placed.')
    const order = page.getByRole('listitem').filter({ hasText: /Order #\d+/ })
    await expect(order).toHaveCount(1)
    await expect(order).toContainText(`ship to ${user.name}`)
    await expect(order).toContainText(`2 × ${P.keyboard.name}`)
    await expect(order).toContainText(`1 × ${P.mouse.name}`)
    await expect(order).toContainText('$237.99')
    await expect(cartNavLink(page)).toHaveText('Cart')
  })

  test('custom delivery name is used on the order', async ({ page, baseURL }) => {
    await signUpViaApi(page.request, baseURL!)
    await addToCart(page, P.ssd.id, 1)
    await page.goto('/checkout')
    await page.getByLabel('Name for delivery').fill('Gift Recipient')
    await page.getByLabel('Delivery address').fill('7 Present Lane')
    await page.getByRole('button', { name: 'Place order' }).click()
    await expect(page.getByRole('listitem').filter({ hasText: /Order #\d+/ })).toContainText('ship to Gift Recipient')
  })

  test('delivery address is required', async ({ page, baseURL }) => {
    await signUpViaApi(page.request, baseURL!)
    await addToCart(page, P.headphones.id, 1)
    await page.goto('/checkout')
    await page.getByRole('button', { name: 'Place order' }).click()
    await expect(page).toHaveURL('/checkout')
    expect(await page.getByLabel('Delivery address').evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true)
  })

  test('buying reduces stock shown in the catalog', async ({ page, baseURL }) => {
    await signUpViaApi(page.request, baseURL!)
    await addToCart(page, P.watch.id, 20) // stock 30 -> 10
    await page.goto('/checkout')
    await page.getByLabel('Delivery address').fill('1 Stock Road')
    await page.getByRole('button', { name: 'Place order' }).click()
    await expect(page.getByRole('status')).toHaveText('Thanks! Your order has been placed.')

    await page.goto('/')
    await expect(productCard(page, P.watch.name)).toContainText(`Only ${P.watch.stock - 20} left`)
  })

  test('overselling is rejected when someone else bought the stock first', async ({ page, playwright, baseURL }) => {
    await signUpViaApi(page.request, baseURL!, newUser('slow'))
    await addToCart(page, P.monitor.id, P.monitor.stock) // the whole stock, as a display snapshot

    // Another shopper buys one monitor in the meantime.
    const other = await playwright.request.newContext({ baseURL })
    await signUpViaApi(other, baseURL!, newUser('fast'))
    await placeOrderViaApi(other, [{ productId: P.monitor.id, quantity: 1 }])
    await other.dispose()

    await page.goto('/checkout')
    await page.getByLabel('Delivery address').fill('9 Too Late Avenue')
    await page.getByRole('button', { name: 'Place order' }).click()
    await expect(page.getByRole('alert')).toHaveText(`Not enough stock for ${P.monitor.name}`)
    await expect(page).toHaveURL('/checkout')
    await expect(cartNavLink(page)).toHaveText(`Cart (${P.monitor.stock})`) // cart kept so the user can adjust
  })
})

test.describe('orders', () => {
  test('a new account has no orders', async ({ page, baseURL }) => {
    await signUpViaApi(page.request, baseURL!)
    await page.goto('/orders')
    await expect(page.getByText('No orders yet.')).toBeVisible()
  })

  test("users only see their own orders", async ({ page, playwright, baseURL }) => {
    const other = await playwright.request.newContext({ baseURL })
    await signUpViaApi(other, baseURL!, newUser('someone'))
    await placeOrderViaApi(other, [{ productId: P.cable.id, quantity: 1 }])
    await other.dispose()

    await signUpViaApi(page.request, baseURL!, newUser('me'))
    await page.goto('/orders')
    await expect(page.getByText('No orders yet.')).toBeVisible()
    await expect(page.getByText(/Order #\d+/)).toHaveCount(0)
  })
})
