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


test('compares both net-target estimates and keeps saved results independent', async ({ page, calculatorPage }) => {
  await page.route('**/api/exchange-rates', route => route.fulfill({ status: 503 }))
  await calculatorPage.goto()
  await calculatorPage.amountInput.fill('5000')
  await calculatorPage.currencySelect.selectOption('PLN')
  const cards = [calculatorPage.b2bResult, calculatorPage.uopResult].map(h => page.getByRole('article').filter({ has: h }))
  const amounts = await Promise.all(cards.map(async card =>
    Number((await card.getByText(/^≈ /).textContent())!.replace(/[^0-9]/g, ''))))
  const action = page.getByRole('button', { name: 'Compare B2B and UoP' })
  await expect(action).toBeVisible()
  await expect(cards[0].getByRole('button', { name: /Compare/ })).toHaveCount(0)
  await expect(cards[1].getByRole('button', { name: /Compare/ })).toHaveCount(0)
  await action.click()
  await expect(page).toHaveURL(/\/compare$/)
  const a = page.getByRole('group', { name: 'Offer A' })
  const b = page.getByRole('group', { name: 'Offer B' })
  const actual = await Promise.all([a.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' }).inputValue(), b.getByRole('spinbutton', { name: 'Gross amount' }).inputValue()])
  expect(actual.map(v => Math.round(Number(v)))).toEqual(amounts)
  await page.getByRole('button', { name: 'Save comparison' }).click()
  await page.goto('/calculator')
  await calculatorPage.chooseTwentyThousandPlnGross()
  await action.click()
  await expect(a.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })).toHaveValue('20000')
  await expect(b.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('20000')
  await page.getByRole('button', { name: /^Open:/ }).click()
  await expect(a.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })).toHaveValue(actual[0])
  await expect(b.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue(actual[1])
})

test('keeps calculator inputs if comparison storage fails and disables invalid transfer', async ({ page, calculatorPage }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function(key, value) {
      if (key === 'approxmate.compareOffer') throw new Error('Storage unavailable')
      return setItem.call(this, key, value)
    }
  })
  await calculatorPage.goto()
  const action = page.getByRole('button', { name: 'Compare B2B and UoP' })
  await calculatorPage.amountInput.clear()
  await expect(action).toBeDisabled()
  await calculatorPage.amountInput.fill('5000')
  await action.click()
  await expect(page.getByRole('alert')).toContainText('Could not transfer the estimates')
  await expect(page).toHaveURL(/\/calculator$/)
  await expect(calculatorPage.amountInput).toHaveValue('5,000')
})

test('groups recruiter message and gradient compare CTA beside the highlighted tax profile', async ({ page }) => {
  for (const [lang, label] of [['en','Compare B2B and UoP'], ['pl','Porównaj B2B i UoP'], ['ua','Порівняти B2B та UoP']]) {
    await page.goto('/calculator')
    await page.locator('#language-select').selectOption(lang)
    const action = page.getByRole('button', { name: label })
    const recruiter = page.locator('section[aria-labelledby="recruiter-title"]')
    const profile = page.locator('[data-tax-profile]')
    const results = page.locator('[aria-labelledby="decision-title"]')
    const recommendations = page.locator('.recommended-next')
    for (const width of [1440, 1200, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(action).toBeVisible()
      expect(await action.evaluate(el => el.closest('article'))).toBeNull()
      const a = (await action.boundingBox())!
      const r = (await recruiter.boundingBox())!
      const p = (await profile.boundingBox())!
      const section = (await results.boundingBox())!
      const n = (await recommendations.boundingBox())!
      expect(a.x + a.width).toBeCloseTo(section.x + section.width, 0)
      expect(r.x).toBeCloseTo(section.x, 0)
      if (width >= 1200) {
        expect(r.y).toBeCloseTo(a.y, 0)
        expect(a.x - (r.x + r.width)).toBeCloseTo(16, 0)
        expect(p.x + p.width).toBeLessThan(r.x)
      } else {
        expect(a.y - (r.y + r.height)).toBeCloseTo(16, 0)
        expect(r.width).toBeCloseTo(section.width, 0)
      }
      expect(n.y - Math.max(r.y + r.height, a.y + a.height, p.y + p.height)).toBeCloseTo(16, 0)
      expect(a.width).toBeLessThan(section.width)
      expect(a.height).toBeGreaterThanOrEqual(44)
      expect(await action.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('linear-gradient')
      expect(await profile.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
      await action.focus()
      await expect(action).toBeFocused()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    }
  }
})
