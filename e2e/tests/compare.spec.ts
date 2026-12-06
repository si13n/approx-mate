import { expect, test } from '../fixtures/app.fixture'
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

test('carries a calculator offer into Compare on mobile without exposing the amount in the URL', async ({ calculatorPage, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await calculatorPage.goto()
  await calculatorPage.chooseTwentyThousandPlnGross()
  await calculatorPage.currencySelect.selectOption('EUR')
  await page.getByRole('combobox', { name: 'Salary period' }).selectOption('day')
  await page.getByRole('combobox', { name: 'Paid days per month' }).selectOption('18')
  await calculatorPage.amountInput.fill('400')

  const uopCard = page.getByRole('article').filter({ has: calculatorPage.uopResult })
  await uopCard.getByRole('button', { name: 'Compare this offer' }).click()
  await expect(page).toHaveURL(/\/compare$/)
  const offerA = page.getByRole('group', { name: 'Offer A' })
  const offerB = page.getByRole('group', { name: 'Offer B' })
  await expect(offerA.getByRole('combobox', { name: 'Contract' })).toHaveValue('UoP')
  await expect(offerA.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('400')
  await expect(offerA.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR')
  await expect(offerA.getByRole('combobox', { name: 'Salary period' })).toHaveValue('day')
  await expect(offerA.getByRole('combobox', { name: 'Paid days per month' })).toHaveValue('18')
  await expect(offerB.getByRole('spinbutton', { name: 'Gross amount' })).toBeEmpty()
  const results = page.getByRole('region', { name: 'Annual take-home', exact: true })
  await expect(results.getByText('Offer A · UoP')).toBeVisible()
  await expect(results.getByText(/^[\d,.]+ PLN$/)).toBeVisible()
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

test('imports conditions for both offers and saves edits after keyboard navigation on mobile', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const hybrid = richJobFixture.expected
  const remote = {
    ...hybrid,
    workMode: { status: 'present', evidence: ['Fully remote'] },
    details: {
      ...hybrid.details,
      facts: {
        ...hybrid.details.facts,
        workArrangement: { status: 'ambiguous', evidence: ['Office cadence TBD'] },
        variablePay: { status: 'conflict', evidence: ['No bonus', '10% bonus'] },
      },
      benefits: [],
    },
  }
  await page.route('**/api/job-analysis', (route) => route.fulfill({
    json: { analysis: JSON.stringify(route.request().postDataJSON()).includes('Fully remote') ? remote : hybrid },
  }))

  async function importOffer(slot: 'A' | 'B', vacancy: string) {
    await jobXRayPage.goto()
    await jobXRayPage.submitVacancy(vacancy)
    await page.getByText('Confirm compensation', { exact: true }).click()
    await page.getByRole('button', { name: '20,000', exact: true }).click()
    await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('PLN')
    await page.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('month')
    await page.getByRole('combobox', { name: 'Contract', exact: true }).selectOption('UoP')
    await page.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('gross')
    await page.getByRole('button', { name: `Use as Offer ${slot}` }).click()
    await expect(page).toHaveURL(/\/compare$/)
  }

  await importOffer('A', richJobFixture.vacancy)
  const preference = page.getByRole('combobox', { name: 'Your preference' })
  await preference.selectOption('A')
  await importOffer('B', 'Fully remote. UoP. 16,000–20,000 PLN gross per month.')
  const table = page.getByRole('table', { name: 'Working conditions' })
  await expect(table.getByRole('row', { name: /Work mode/ })).toHaveText(/Hybrid.*Fully remote/)
  await expect(table.getByRole('row', { name: /Office attendance/ })).toHaveText(/Two office days per week.*Not specified/)
  await expect(table.getByRole('row', { name: /Bonus or equity/ })).toHaveText(/Annual performance bonus.*Not specified/)
  await expect(table.getByText('Private medical insurance')).toBeVisible()
  await expect(preference).toHaveValue('')
  const financial = page.getByRole('region', { name: 'Difference in annual take-home' })
  await expect(financial).toContainText('Both offers have the same annual take-home.')

  const edit = page.getByRole('button', { name: 'Edit conditions · Offer B' })
  await edit.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Edit conditions · Offer B' })
  const workMode = dialog.getByRole('textbox', { name: 'Work mode' })
  await expect(workMode).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Save conditions' })).toBeFocused()
  await dialog.getByRole('textbox', { name: 'Benefits' }).fill('Temporary edit')
  await page.keyboard.press('Escape')
  await expect(edit).toBeFocused()
  await expect(table.getByText('Temporary edit')).toHaveCount(0)

  await edit.click()
  await dialog.getByRole('textbox', { name: 'Benefits' }).fill('Home-office allowance')
  await dialog.getByRole('button', { name: 'Save conditions' }).click()
  await expect(edit).toBeFocused()
  await preference.selectOption('B')
  await page.reload()
  await expect(preference).toHaveValue('B')
  await expect(table.getByText('Home-office allowance')).toBeVisible()
  await expect(table.getByText('Private medical insurance')).toBeVisible()
  await expect(financial).toContainText('Both offers have the same annual take-home.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
