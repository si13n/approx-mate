import { expect, test } from '../fixtures/app.fixture'

test('calculator applies a gross PLN scenario and shows both contract results', async ({
  calculatorPage,
}) => {
  await calculatorPage.goto()

  // Use a public quick-scenario control so the test follows the real user flow.
  await calculatorPage.chooseTwentyThousandPlnGross()

  await expect(calculatorPage.amountInput).toHaveValue('20,000')
  await expect(calculatorPage.currencySelect).toHaveValue('PLN')
  await expect(calculatorPage.grossMode).toHaveAttribute('aria-checked', 'true')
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
