import { expect, test } from '../fixtures/app.fixture'
import type { Page } from '@playwright/test'
import { richJobFixture } from '../../worker/jobAnalysisFixtures'

test('compares two offers and applies only unbilled days to annual compensation', async ({ page }) => {
  await page.route('**/api/exchange-rates', (route) => route.fulfill({
    json: { source: 'NBP', effectiveDate: '2026-12-04', rates: { PLN_PLN: 1, USD_PLN: 4, EUR_PLN: 4.2 } },
  }))
  await page.goto('/compare')

  const offerA = page.getByRole('group', { name: 'Offer A' })
  const offerB = page.getByRole('group', { name: 'Offer B' })
  const summary = page.getByRole('region', { name: 'Difference in annual take-home' })
  await expect(summary).toContainText('Enter two valid offers')
  await expect(page.getByText('2026 tax rules · NBP rates · Dec 4, 2026')).toBeVisible()

  await offerA.getByRole('combobox', { name: 'Currency' }).selectOption('EUR')
  await offerA.getByRole('combobox', { name: 'Salary period' }).selectOption('day')
  await offerA.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' }).fill('400')
  await offerA.getByRole('combobox', { name: 'Paid days per month' }).selectOption('18')
  await offerB.getByRole('spinbutton', { name: 'Gross amount' }).fill('450000')
  await offerB.getByRole('combobox', { name: 'Salary period' }).selectOption('year')

  await expect(offerA.getByText('362,880.00 PLN', { exact: true })).toBeVisible()
  await expect(offerB.getByText('450,000.00 PLN', { exact: true })).toBeVisible()
  await expect(summary).toContainText(/Offer [AB] has higher annual take-home/)
  const difference = summary.getByText(/^[\d,.]+ PLN$/)
  const previousDifference = await difference.textContent()
  expect(previousDifference).toBeTruthy()
  await offerB.getByRole('spinbutton', { name: /^Paid leave/ }).fill('26')
  await expect(difference).toHaveText(previousDifference ?? '')

  const unbilledDays = offerA.getByRole('spinbutton', { name: /^Unbilled days/ })
  await unbilledDays.fill('5')
  await expect(offerA.getByText('354,480.00 PLN', { exact: true })).toBeVisible()
  await expect(offerA.getByText('8,400.00 PLN', { exact: true })).toBeVisible()
  await expect(difference).not.toHaveText(previousDifference ?? '')
  await unbilledDays.fill('217')
  await expect(unbilledDays).toHaveAttribute('aria-invalid', 'true')
  await expect(summary).toContainText('Enter two valid offers')
})

test('carries both calculator estimates into Compare on mobile without exposing the amount in the URL', async ({ calculatorPage, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await calculatorPage.goto()
  await calculatorPage.chooseTwentyThousandPlnGross()
  await calculatorPage.currencySelect.selectOption('EUR')
  await page.getByRole('combobox', { name: 'Salary period' }).selectOption('day')
  await page.getByRole('combobox', { name: 'Paid days per month' }).selectOption('18')
  await calculatorPage.amountInput.fill('400')

  const action = page.getByRole('button', { name: 'Compare B2B and UoP' })
  await expect(action).toHaveCount(1)
  await action.press('Enter')
  await expect(page).toHaveURL(/\/compare$/)
  const offerA = page.getByRole('group', { name: 'Offer A' })
  const offerB = page.getByRole('group', { name: 'Offer B' })
  await expect(offerA.getByRole('combobox', { name: 'Contract' })).toHaveValue('B2B')
  await expect(offerA.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })).toHaveValue('400')
  await expect(offerA.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR')
  await expect(offerA.getByRole('combobox', { name: 'Salary period' })).toHaveValue('day')
  await expect(offerA.getByRole('combobox', { name: 'Paid days per month' })).toHaveValue('18')
  await expect(offerB.getByRole('combobox', { name: 'Contract' })).toHaveValue('UoP')
  await expect(offerB.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('400')
  await expect(offerB.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR')
  await expect(offerB.getByRole('combobox', { name: 'Salary period' })).toHaveValue('day')
  await expect(offerB.getByRole('combobox', { name: 'Paid days per month' })).toHaveValue('18')
  const results = page.getByRole('region', { name: 'Annual take-home', exact: true })
  await expect(results.getByText('Offer A · B2B')).toBeVisible()
  await expect(results.getByText('Offer B · UoP')).toBeVisible()
  await expect(results.locator('dl dd').filter({ hasText: /^[\d,.]+ PLN$/ })).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('uses the same desktop content width as Job X-Ray', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/compare')
  const summary = await page.getByRole('region', { name: 'Annual take-home', exact: true }).boundingBox()
  await page.goto('/job-xray')
  const source = await page.locator('form').boundingBox()
  expect(summary?.x).toBe(source?.x)
  expect(summary?.width).toBe(source?.width)
})

test('imports compensation into both slots without replacing the other on mobile', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.route('**/api/job-analysis', (route) => route.fulfill({
    json: { analysis: richJobFixture.expected },
  }))

  async function importOffer(slot: 'A' | 'B', amount: string) {
    await jobXRayPage.goto()
    await jobXRayPage.submitVacancy(richJobFixture.vacancy)
    await page.getByRole('button', { name: 'Use salary' }).click()
    await page.getByRole('button', { name: amount, exact: true }).click()
    await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('PLN')
    await page.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('month')
    await page.getByRole('combobox', { name: 'Contract', exact: true }).selectOption('UoP')
    await page.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('gross')
    await page.getByRole('button', { name: `Use as Offer ${slot}` }).click()
    await expect(page).toHaveURL(/\/compare$/)
    const importedOffer = page.getByRole('group', { name: `Offer ${slot}` })
    await expect(importedOffer.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue(amount.replace(',', ''))
  }

  await page.route('https://www.googletagmanager.com/**', route => route.abort())
  await importOffer('A', '20,000')
  expect(await comparisonEvents(page)).toEqual([])
  await importOffer('B', '16,000')
  await expect.poll(() => comparisonEvents(page)).toEqual([['event', 'comparison_completed']])
  const offerA = page.getByRole('group', { name: 'Offer A' })
  const offerB = page.getByRole('group', { name: 'Offer B' })
  await expect(offerA.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('20000')
  await expect(offerB.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('16000')
  await expect(page.getByRole('heading', { name: 'Working conditions' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Difference in annual take-home' })).toContainText('Offer A has higher annual take-home.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

async function comparisonEvents(page: Page) {
  return page.evaluate(() => (window.dataLayer ?? [])
    .map(event => Array.from(event as ArrayLike<unknown>))
    .filter(([type, name]) => type === 'event' && typeof name === 'string' && name.startsWith('comparison_')))
}

test('tracks a completed comparison once and each successful save without payloads', async ({ page }) => {
  await page.route('https://www.googletagmanager.com/**', route => route.abort())
  await page.goto('/compare')
  const a = page.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })
  const b = page.getByRole('spinbutton', { name: 'Gross amount' })
  const save = page.getByRole('button', { name: 'Save comparison' })
  await a.fill('21000')
  await b.fill('0')
  await expect(save).toBeDisabled()
  expect(await comparisonEvents(page)).toEqual([])
  await b.fill('17000')
  await expect.poll(() => comparisonEvents(page)).toEqual([['event', 'comparison_completed']])
  await b.clear()
  await expect(save).toBeDisabled()
  await b.fill('18000')
  await a.fill('22000')
  await save.click()
  await save.click()
  expect(await comparisonEvents(page)).toEqual([
    ['event', 'comparison_completed'],
    ['event', 'comparison_saved'],
    ['event', 'comparison_saved'],
  ])

  await page.reload()
  await expect(save).toBeEnabled()
  expect(await comparisonEvents(page)).toEqual([])
  await page.getByRole('button', { name: /^Open:/ }).first().click()
  expect(await comparisonEvents(page)).toEqual([])
  await b.fill('19000')
  await expect.poll(() => comparisonEvents(page)).toEqual([['event', 'comparison_completed']])
})

test('ignores failed saves and keeps comparison usable when analytics throws', async ({ page }) => {
  await page.route('https://www.googletagmanager.com/**', route => route.abort())
  await page.goto('/compare')
  const a = page.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })
  const b = page.getByRole('spinbutton', { name: 'Gross amount' })
  const save = page.getByRole('button', { name: 'Save comparison' })
  const saved = page.getByRole('region', { name: 'Saved comparisons' })
  await a.fill('20000')
  await b.fill('18000')
  await expect.poll(() => comparisonEvents(page)).toEqual([['event', 'comparison_completed']])
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('approxmate.savedComparison.')) throw new DOMException('Storage full', 'QuotaExceededError')
      write.call(this, key, value)
    }
  })
  await save.click()
  await expect(saved.getByRole('status')).toContainText('Couldn’t save this comparison.')
  expect(await comparisonEvents(page)).toEqual([['event', 'comparison_completed']])
  await page.reload()
  await page.evaluate(() => { window.gtag = () => { throw new Error('Analytics unavailable') } })
  await a.fill('21000')
  await save.click()
  await expect(saved.getByRole('status')).toHaveText('Comparison saved.')
})
