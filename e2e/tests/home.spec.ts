import { expect, test } from '../fixtures/app.fixture'

for (const viewport of [
  { width: 1440, height: 938 },
  { width: 390, height: 844 },
]) {
  test.describe(`Home calculator at ${viewport.width}px`, () => {
    test.use({ viewport })

    test('fits the Polish label and arrow inside the calculator button', async ({ homePage, page }) => {
      await page.addInitScript(() => localStorage.setItem('approxmate.language', 'pl'))
      await homePage.goto()
      const action = page.getByRole('button', { name: 'Zobacz szczegółowe obliczenia' })
      await expect(action).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(await action.evaluate(button => button.scrollWidth <= button.clientWidth)).toBe(true)
      await action.press('Enter')
      await expect(page).toHaveURL(/\/calculator$/)
    })

    test('updates the preview and carries the maximum slider value into Calculator', async ({
      calculatorPage,
      homePage,
      page,
    }) => {
      await homePage.goto()
      await expect(homePage.heading).toContainText('Know what the offer')
      await expect(homePage.grossAmount).toHaveValue(/^22\s000$/)
      const previousTakeHome = await homePage.takeHomeAmount.textContent()

      await homePage.salarySlider.press('End')
      await expect(homePage.salarySlider).toHaveValue('100000')
      await expect(homePage.grossAmount).toHaveValue(/^100\s000$/)
      await expect(homePage.takeHomeAmount).not.toHaveText(previousTakeHome ?? '')

      await homePage.openDetailedCalculator()
      await expect(page).toHaveURL(/\/calculator$/)
      await expect(calculatorPage.amountInput).toHaveValue('100,000')
      await expect(calculatorPage.currencySelect).toHaveValue('PLN')
      await expect(calculatorPage.grossMode).toBeChecked()
      await expect(calculatorPage.resultHeading).toHaveText('Offered gross 100,000 PLN / month')
      await expect(page.getByRole('slider', { name: 'Quick amount' })).toHaveValue('100000')
    })

    test('validates manual input and carries the exact amount into Calculator once', async ({
      calculatorPage,
      homePage,
      page,
    }) => {
      await homePage.goto()
      await homePage.grossAmount.clear()
      await expect(homePage.grossAmount).toHaveAttribute('aria-invalid', 'true')
      await expect(homePage.detailedCalculatorButton).toBeDisabled()
      await expect(page.getByText(/Enter a whole amount/)).toBeVisible()

      await homePage.grossAmount.fill('100 001')
      await expect(homePage.detailedCalculatorButton).toBeDisabled()

      await homePage.grossAmount.fill('23 450')
      await expect(homePage.detailedCalculatorButton).toBeEnabled()
      await homePage.openDetailedCalculator()
      await expect(page).toHaveURL(/\/calculator$/)
      await expect(calculatorPage.amountInput).toHaveValue('23,450')
      await expect(calculatorPage.currencySelect).toHaveValue('PLN')
      await expect(calculatorPage.grossMode).toBeChecked()
      await expect(calculatorPage.resultHeading).toHaveText('Offered gross 23,450 PLN / month')

      await page.reload()
      await expect(calculatorPage.resultHeading).toHaveText('To take home $5,000 / month')
    })
  })
}

test('opening Calculator with no stored home scenario uses its defaults', async ({
  calculatorPage,
  page,
}) => {
  await page.goto('/calculator?from=home')
  await expect(page).toHaveURL(/\/calculator$/)
  await expect(calculatorPage.amountInput).toHaveValue('5,000')
  await expect(calculatorPage.currencySelect).toHaveValue('USD')
  await expect(calculatorPage.grossMode).not.toBeChecked()
})
