import { expect, test } from '@playwright/test'

test.describe('public website', () => {
  test('homepage shows the tagline, products and contact details from the CMS', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Digitalize your')
    await expect(page.getByRole('link', { name: /BizOS/ }).first()).toBeVisible()
    await expect(page.locator('footer')).toContainText('+94 77 791 2897')
    await expect(page).toHaveTitle(/DIO Solutions/)
  })

  test('refreshing a nested route works and unknown pages show the 404 page', async ({ page }) => {
    await page.goto('/products/bizos')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('BizOS')
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Products')

    await page.goto('/products/does-not-exist')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('does not exist')
  })

  test('keyboard users can skip to the content', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard test runs on desktop')
    await page.goto('/')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  })

  test('mobile menu opens, navigates and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only')
    await page.goto('/')
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Services' }).click()
    await expect(page).toHaveURL(/\/services$/)
    await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeHidden()
  })
})

test.describe('contact form', () => {
  test('shows validation errors for an empty form', async ({ page }) => {
    await page.goto('/contact')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByText('Please enter your name.')).toBeVisible()
    await expect(page.getByText('Please agree to the privacy policy')).toBeVisible()
  })

  test('a real visitor can send a message', async ({ page, isMobile }) => {
    test.skip(isMobile, 'one real submission per run is enough')
    await page.goto('/contact')
    await page.getByLabel('Full name').fill('E2E Test Visitor')
    await page.getByLabel('Email').fill(`e2e+${Date.now()}@example.com`)
    await page.getByLabel('How can we help?').fill('This is an automated end-to-end test of the contact form.')
    await page.getByRole('checkbox').check()
    await page.waitForTimeout(3500) // like a human: the time trap needs at least 3 seconds
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByRole('status')).toContainText('Thank you')
  })
})

test.describe('company pages and search', () => {
  test('about page shows company text and leadership from the CMS', async ({ page }) => {
    await page.goto('/about')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('About DIO Solutions')
    await expect(page.getByText('Vishmi Sandamali')).toBeVisible()
  })

  test('FAQ answers open and close', async ({ page }) => {
    await page.goto('/faq')
    const question = page.getByRole('button', { name: 'Do you train our staff?' })
    await question.click()
    await expect(question).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('our team trains your staff')).toBeVisible()
  })

  test('site search finds products', async ({ page }) => {
    await page.goto('/search')
    await page.getByLabel('Search products, services and articles').fill('payroll')
    await expect(page.getByRole('link', { name: /Payroll System/ })).toBeVisible()
    await expect(page).toHaveURL(/q=payroll/)
  })

  test('careers shows a friendly message when there are no openings', async ({ page }) => {
    await page.goto('/careers')
    await expect(page.getByText('There are no open positions right now')).toBeVisible()
  })
})
