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

test('uses a compact responsive homepage preview and consistent type scale in every language', async ({ page }) => {
  for (const lang of ['en', 'pl', 'ua']) {
    await page.goto('/')
    await page.locator('#language-select').selectOption(lang)
    for (const width of [320, 390, 768, 1440, 1680]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 938 })
      await page.evaluate(() => document.fonts.ready)
      const input = page.locator('.home-amount__value')
      await expect(page.locator('.home-result__assumptions')).toHaveCount(0)
      await input.fill('22000')
      await input.blur()
      if (width === 390 || width === 1440) {
        await test.info().attach(`homepage-${lang}-${width}`, { body: await page.screenshot(), contentType: 'image/png' })
      }
      await page.locator('.new-home-salary-slider').press('End')
      await expect(input).toHaveValue(/^100\s000$/)
      const layout = await page.evaluate(() => {
        const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
        const box = (selector: string) => get(selector).getBoundingClientRect()
        const hero = box('.home-hero')
        const controls = box('.home-calculator-controls')
        const result = box('.home-result')
        const main = box('.home-result__main')
        const amount = box('.home-amount')
        const track = box('.home-slider__track-area')
        const center = track.top + track.height / 2
        const labels = Array.from(get('.home-slider__labels').children, element => element.getBoundingClientRect())
        const selectors = ['.home-hero__title', '.home-hero__subtitle', '.home-amount__value', '.home-amount__unit',
          '.home-slider__labels', '.home-result__lead', '.home-result__value', '.home-result__currency',
          '.home-result__cta']
        const fontSizes = new Set(selectors.map(selector => getComputedStyle(get(selector)).fontSize))
        return {
          gaps: [controls.top - hero.bottom, result.top - controls.bottom],
          widths: [hero.width, controls.width, result.width],
          resultGap: box('.home-result__cta').top - main.bottom,
          topGap: hero.top - box('header').bottom,
          sliderGaps: [center - amount.bottom, main.top - center],
          labelOverlap: labels.some(label => ['.home-result__lead', '.home-result__value', '.home-result__currency'].some(selector => {
            const item = box(selector)
            return label.left < item.right && label.right > item.left && label.top < item.bottom && label.bottom > item.top
          })),
          numberAxisDelta: Math.abs(
            box('.home-amount__value').left + box('.home-amount__value').width / 2 -
            box('.home-result__value').left - box('.home-result__value').width / 2
          ),
          equalNumbers: getComputedStyle(get('.home-amount__value')).fontSize === getComputedStyle(get('.home-result__value')).fontSize,
          typeSizes: fontSizes.size,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          clipped: selectors.filter(selector => {
            const element = get(selector)
            if (element instanceof HTMLInputElement) {
              const canvas = document.createElement('canvas').getContext('2d')!
              const style = getComputedStyle(element)
              canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
              return canvas.measureText(element.value).width > element.clientWidth + 1
            }
            const range = document.createRange()
            range.selectNodeContents(element)
            const bounds = range.getBoundingClientRect()
            return bounds.left < -1 || bounds.right > document.documentElement.clientWidth + 1
          }),
          ctaHeight: box('.home-result__cta').height,
          sliderHeight: box('.new-home-salary-slider').height,
        }
      })
      expect(layout.gaps[1]).toBeCloseTo(8, 0)
      expect(layout.labelOverlap).toBe(false)
      expect(layout.numberAxisDelta).toBeLessThan(1)
      if (width >= 768) expect(layout.sliderGaps[0]).toBeCloseTo(layout.sliderGaps[1], 0)
      if (width >= 1200) expect(layout.topGap).toBeLessThanOrEqual(100)
      expect(layout.gaps[0]).toBe(width < 768 ? 24 : 32)
      expect(layout.widths[0]).toBeCloseTo(layout.widths[1], 0)
      expect(layout.widths[1]).toBeCloseTo(layout.widths[2], 0)
      expect(layout.resultGap).toBeCloseTo(36, 0)
      expect(layout.equalNumbers).toBe(true)
      expect(layout.typeSizes).toBeLessThanOrEqual(width >= 1200 ? 4 : 3)
      expect(layout.overflow).toBe(false)
      expect(layout.clipped).toEqual([])
      expect(layout.ctaHeight).toBeGreaterThanOrEqual(44)
      expect(layout.sliderHeight).toBeGreaterThanOrEqual(44)
      await input.focus()
      await expect(input).toBeFocused()
      await page.locator('.new-home-salary-slider').press('Home')
      await expect(input).toHaveValue('5000')
      await page.locator('.home-result__cta').focus()
      await expect(page.locator('.home-result__cta')).toBeFocused()
    }
  }
})

test('keeps the hero higher in a tall desktop viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1411, height: 1263 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const topGap = await page.evaluate(() =>
    document.querySelector('.home-hero')!.getBoundingClientRect().top -
    document.querySelector('header')!.getBoundingClientRect().bottom
  )
  expect(topGap).toBeGreaterThanOrEqual(24)
  expect(topGap).toBeLessThanOrEqual(165)
  await test.info().attach('homepage-tall-desktop', { body: await page.screenshot(), contentType: 'image/png' })
})
