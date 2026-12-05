import { expect, test } from '../fixtures/app.fixture'

test('calculator applies a gross PLN scenario and shows both contract results', async ({
  calculatorPage,
}) => {
  await calculatorPage.goto()

  // Use a public quick-scenario control so the test follows the real user flow.
  await calculatorPage.chooseTwentyThousandPlnGross()

  await expect(calculatorPage.amountInput).toHaveValue('20,000')
  await expect(calculatorPage.currencySelect).toHaveValue('PLN')
  await expect(calculatorPage.grossMode).toBeChecked()
  await expect(calculatorPage.resultHeading).toContainText(
    'Offered gross 20,000 PLN / month',
  )
  await expect(calculatorPage.b2bResult).toBeVisible()
  await expect(calculatorPage.uopResult).toBeVisible()
})

test('labels the monthly estimate, active assumptions and dated NBP rates', async ({
  calculatorPage,
  page,
}) => {
  await page.route('**/api/exchange-rates', (route) => route.fulfill({
    json: {
      source: 'NBP',
      effectiveDate: '2026-12-04',
      rates: { PLN_PLN: 1, USD_PLN: 4, EUR_PLN: 4.2 },
    },
  }))
  await calculatorPage.goto()
  await expect(page.getByText('2026 tax rules', { exact: true })).toBeVisible()
  await expect(page.getByText('Annual estimate ÷ 12 for monthly averages')).toBeVisible()
  await expect(page.getByRole('link', { name: 'NBP rates · Dec 4, 2026' })).toBeVisible()
  await expect(page.getByText('12% ryczałt · Full ZUS · Excl. VAT')).toBeVisible()
  await expect(page.getByText('KUP 250 PLN · PPK off')).toBeVisible()

  await page.getByRole('button', { name: /Edit tax profile/ }).click()
  await page.getByRole('combobox', { name: 'Ryczałt rate' }).selectOption('0.085')
  await page.getByRole('switch', { name: 'PPK contribution' }).click()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('8.5% ryczałt · Full ZUS · Excl. VAT')).toBeVisible()
  await expect(page.getByText('KUP 250 PLN · PPK on')).toBeVisible()
})

test('recalculates a daily offer when the paid days change on mobile', async ({
  calculatorPage,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/exchange-rates', (route) => route.fulfill({ status: 503 }))
  await calculatorPage.goto()
  await calculatorPage.chooseTwentyThousandPlnGross()
  await calculatorPage.currencySelect.selectOption('EUR')
  const period = page.getByRole('combobox', { name: 'Salary period' })
  await period.selectOption('day')
  await calculatorPage.amountInput.fill('400')
  const paidDays = page.getByRole('combobox', { name: 'Paid days per month' })
  await expect(paidDays).toHaveValue('20')
  await expect(calculatorPage.resultHeading).toHaveText('Offered gross €400 / day')
  const b2bCard = page.getByRole('article').filter({ has: calculatorPage.b2bResult })
  await b2bCard.locator('summary').click()
  const monthlyTakeHome = b2bCard.getByText(/^Monthly average · /)
  const previous = await monthlyTakeHome.textContent()

  await paidDays.selectOption('18')
  await expect(page.getByText('18 paid days / month')).toBeVisible()
  await expect(monthlyTakeHome).not.toHaveText(previous ?? '')
  await expect(calculatorPage.amountInput).toHaveValue('400')
  await expect(page.getByText('Built-in exchange rates')).toBeVisible()

  await period.selectOption('month')
  await expect(calculatorPage.amountInput).toHaveValue('7,200')
  await expect(paidDays).toHaveCount(0)
})

test('prioritizes the selected currency and period and fits both result cards on mobile', async ({
  calculatorPage,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await calculatorPage.goto()
  const netMode = page.getByRole('radio', { name: 'What I want to take home' })
  await expect(netMode).toBeChecked()
  await netMode.press('ArrowRight')
  await expect(calculatorPage.grossMode).toBeChecked()
  await calculatorPage.currencySelect.selectOption('EUR')
  await page.getByRole('combobox', { name: 'Salary period' }).selectOption('year')

  const cards = [calculatorPage.b2bResult, calculatorPage.uopResult].map((heading) =>
    page.getByRole('article').filter({ has: heading }),
  )
  const disclosures = cards.map((card) => card.locator('summary'))
  const actions = [
    page.getByRole('button', { name: 'Edit tax profile' }),
    page.getByRole('button', { name: 'Copy', exact: true }),
    ...disclosures,
  ]
  for (const action of actions) {
    const bounds = await action.boundingBox()
    expect(bounds?.height).toBeGreaterThanOrEqual(44)
    expect(bounds?.width).toBeGreaterThanOrEqual(44)
  }

  for (const card of cards) {
    await expect(card.getByText(/^≈ €[\d,.]+$/)).toBeVisible()
    await expect(card.getByText('take-home / year')).toBeVisible()
    await expect(card.getByText('Other currencies / year')).toBeHidden()
    await expect(card.getByText('GROSS / H')).toBeHidden()
    expect(await card.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(390)
  }
  await disclosures[0].press('Enter')
  for (const card of cards) {
    await expect(card.getByText('Other currencies / year')).toBeVisible()
    await expect(card.getByText('GROSS / H')).toBeVisible()
    await expect(card.getByText('Where the money goes', { exact: true })).toBeVisible()
  }
  await disclosures[1].click()
  for (const card of cards) await expect(card.getByText('Other currencies / year')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
