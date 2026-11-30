// Sign up, sign in, sign out, validation errors, and protected-route redirects.
import { expect, test } from '@playwright/test'
import { newUser, signInViaUi, signUpViaApi, signUpViaUi } from '../support/app'

test.describe('auth', () => {
  test('sign up through the form signs the user in', async ({ page }) => {
    const user = newUser('signup')
    await page.goto('/')
    await page.getByRole('link', { name: 'Sign in' }).click()
    await page.getByRole('link', { name: 'Create an account' }).click()
    await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible()
    await signUpViaUi(page, user)

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('navigation')).toContainText(user.name)
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })

  test('sign out returns to the signed-out navbar and survives reload', async ({ page, baseURL }) => {
    await signUpViaApi(page.request, baseURL!)
    await page.goto('/')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  })

  test('sign in with valid credentials', async ({ page, playwright, baseURL }) => {
    const api = await playwright.request.newContext({ baseURL })
    const user = await signUpViaApi(api, baseURL!)
    await api.dispose()

    await page.goto('/sign-in')
    await signInViaUi(page, user)
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('navigation')).toContainText(user.name)
  })

  test('wrong password shows an error and stays signed out', async ({ page, playwright, baseURL }) => {
    const api = await playwright.request.newContext({ baseURL })
    const user = await signUpViaApi(api, baseURL!)
    await api.dispose()

    await page.goto('/sign-in')
    await signInViaUi(page, { ...user, password: 'wrong-password-999' })
    await expect(page.getByText(/invalid email or password/i)).toBeVisible()
    await expect(page).toHaveURL('/sign-in')
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  })

  test('signing up with an email that is already registered shows an error', async ({ page, playwright, baseURL }) => {
    const api = await playwright.request.newContext({ baseURL })
    const existing = await signUpViaApi(api, baseURL!)
    await api.dispose()

    await page.goto('/sign-up')
    await signUpViaUi(page, { ...newUser('dup'), email: existing.email })
    await expect(page.getByText(/already exists/i)).toBeVisible()
    await expect(page).toHaveURL('/sign-up')
  })

  test('password shorter than 8 characters is blocked by the form', async ({ page }) => {
    await page.goto('/sign-up')
    await signUpViaUi(page, { ...newUser('short'), password: 'short' })
    await expect(page).toHaveURL('/sign-up')
    const valid = await page.getByLabel('Password').evaluate((el: HTMLInputElement) => el.validity.valid)
    expect(valid).toBe(false)
  })

  for (const path of ['/orders', '/checkout']) {
    test(`${path} redirects a signed-out visitor to sign in, then back`, async ({ page, playwright, baseURL }) => {
      const api = await playwright.request.newContext({ baseURL })
      const user = await signUpViaApi(api, baseURL!)
      await api.dispose()

      await page.goto(path)
      await expect(page).toHaveURL('/sign-in')
      await signInViaUi(page, user)
      await expect(page).toHaveURL(path)
    })
  }
})
