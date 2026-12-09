import { readFile } from 'node:fs/promises'
import { expect, test } from '../fixtures/app.fixture'

test('saves in one action and restores separate comparisons in a new tab', async ({ page, context }) => {
  await page.goto('/compare')
  const saved = page.getByRole('region', { name: 'Saved comparisons' })
  const save = saved.getByRole('button', { name: 'Save comparison' })
  await expect(save).toBeDisabled()
  await expect(saved.getByRole('button', { name: 'Download JSON' })).toHaveCount(0)
  await expect(saved).toContainText('No saved comparisons yet.')

  const offerA = page.getByRole('group', { name: 'Offer A' })
  const amountA = offerA.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })
  await amountA.fill('400')
  await offerA.getByRole('combobox', { name: 'Currency' }).selectOption('EUR')
  await offerA.getByRole('combobox', { name: 'Salary period' }).selectOption('day')
  await page.getByRole('spinbutton', { name: 'Gross amount' }).fill('17000')

  await save.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(save).toBeFocused()
  await expect(saved.getByRole('status')).toHaveText('Comparison saved.')
  await expect(saved.getByText('400 EUR/day vs 17,000 PLN/month')).toBeVisible()

  await amountA.fill('500')
  await save.click()
  await expect(saved.getByRole('listitem')).toHaveCount(2)
  await amountA.fill('900')
  const downloadButton = saved.getByRole('button', { name: 'Download JSON' })
  await downloadButton.focus()
  const downloaded = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  const file = await downloaded
  expect(file.suggestedFilename()).toBe('approxmate-comparisons.json')
  const payload = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(payload).toEqual({
    version: 1,
    comparisons: [500, 400].map((amount) => ({
      id: expect.any(String),
      savedAt: expect.any(Number),
      offers: {
        A: { amount: String(amount), currency: 'EUR', period: 'day', contract: 'B2B', paidDaysPerMonth: 20, paidLeave: '', unbilledDays: '0' },
        B: { amount: '17000', currency: 'PLN', period: 'month', contract: 'UoP', paidDaysPerMonth: 20, paidLeave: '', unbilledDays: '0' },
      },
    })),
  })
  await expect(downloadButton).toBeFocused()

  await page.close()
  const reopened = await context.newPage()
  await reopened.goto('/compare')
  const restoredAmount = reopened.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })
  await expect(restoredAmount).toBeEmpty()
  await reopened.getByRole('button', { name: /^Open: 400 EUR/ }).click()
  await expect(reopened.getByRole('heading', { name: 'Annual take-home', exact: true })).toBeFocused()
  await expect(restoredAmount).toHaveValue('400')
  await expect(reopened.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('17000')
  const restoredOfferA = reopened.getByRole('group', { name: 'Offer A' })
  await expect(restoredOfferA.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR')
  await expect(restoredOfferA.getByRole('combobox', { name: 'Salary period' })).toHaveValue('day')
  await reopened.getByRole('button', { name: /^Open: 500 EUR/ }).click()
  await expect(restoredAmount).toHaveValue('500')

  const remove = reopened.getByRole('button', { name: /^Delete: 400 EUR/ })
  await remove.click()
  const deleteDialog = reopened.getByRole('dialog', { name: 'Delete comparison?' })
  await expect(deleteDialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await reopened.keyboard.press('Escape')
  await expect(remove).toBeFocused()
  await remove.click()
  await deleteDialog.getByRole('button', { name: 'Delete' }).click()
  await expect(reopened.getByRole('heading', { name: 'Saved comparisons' })).toBeFocused()
  await reopened.reload()
  await expect(remove).toHaveCount(0)
  await expect(reopened.getByRole('button', { name: /^Open: 500 EUR/ })).toBeVisible()
})

test('keeps comparisons saved with a custom name before one-click saving', async ({ page }) => {
  await page.addInitScript(() => {
    const offer = { amount: '17000', currency: 'PLN', contract: 'UoP', period: 'month', paidDaysPerMonth: 20,
      paidLeave: '', unbilledDays: '0', conditions: { workMode: 'Remote' } }
    localStorage.setItem('approxmate.savedComparison.damaged', '{')
    localStorage.setItem('approxmate.savedComparison.legacy', JSON.stringify({
      name: 'Earlier shortlist', savedAt: Date.now(), offers: { A: offer, B: { ...offer, amount: '20000' }, preferred: 'B' },
    }))
  })
  await page.goto('/compare')
  await page.getByRole('button', { name: /^Open: Earlier shortlist,/ }).click()
  await expect(page.getByRole('group', { name: 'Offer A' }).getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('17000')
  await expect(page.getByRole('group', { name: 'Offer B' }).getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('20000')
  await expect(page.getByRole('heading', { name: 'Working conditions' })).toHaveCount(0)
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON' }).click()
  const file = await downloaded
  const { comparisons } = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(comparisons).toHaveLength(1)
  expect(comparisons[0].name).toBe('Earlier shortlist')
  expect(comparisons[0]).not.toHaveProperty('preferred')
  expect(comparisons[0].offers.A).not.toHaveProperty('conditions')
})

test('reports a storage write failure without adding a saved comparison', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('approxmate.savedComparison.')) throw new DOMException('Storage full', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await page.goto('/compare')
  const amount = page.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' })
  await amount.fill('20000')
  await page.getByRole('spinbutton', { name: 'Gross amount' }).fill('17000')
  await page.getByRole('button', { name: 'Save comparison' }).click()
  await expect(page.getByRole('region', { name: 'Saved comparisons' }).getByRole('status')).toContainText('Couldn’t save this comparison.')
  await expect(amount).toHaveValue('20000')
  await expect(page.getByText('No saved comparisons yet.')).toBeVisible()
})

test('leaves saved comparisons available when creating the download fails', async ({ page }) => {
  await page.addInitScript(() => {
    URL.createObjectURL = () => { throw new Error('Object URLs unavailable') }
  })
  await page.goto('/compare')
  await page.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' }).fill('20000')
  await page.getByRole('spinbutton', { name: 'Gross amount' }).fill('17000')
  const saved = page.getByRole('region', { name: 'Saved comparisons' })
  await saved.getByRole('button', { name: 'Save comparison' }).click()
  await saved.getByRole('button', { name: 'Download JSON' }).click()
  await expect(saved.getByRole('status')).toContainText('Couldn’t download the comparisons.')
  await expect(saved.getByRole('listitem')).toHaveCount(1)
})

for (const locale of [
  { code: 'pl', htmlLang: 'pl', title: 'Zapisane porównania', save: 'Zapisz porównanie', period: 'miesiąc', invoice: 'Kwota faktury bez VAT', gross: 'Kwota brutto', download: 'Pobierz JSON', remove: 'Usuń' },
  { code: 'ua', htmlLang: 'uk', title: 'Збережені порівняння', save: 'Зберегти порівняння', period: 'місяць', invoice: 'Сума інвойсу без ПДВ', gross: 'Сума брутто', download: 'Завантажити JSON', remove: 'Видалити' },
]) {
  test(`fits saving and deleting in ${locale.code} at 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await page.addInitScript((code) => localStorage.setItem('approxmate.language', code), locale.code)
    await page.goto('/compare')
    await page.getByRole('spinbutton', { name: locale.invoice }).fill('20000')
    await page.getByRole('spinbutton', { name: locale.gross }).fill('17000')
    await page.getByRole('button', { name: locale.save }).click()
    const saved = page.getByRole('region', { name: locale.title })
    await expect(saved.getByRole('listitem')).toHaveCount(1)
    await expect(saved.getByRole('button', { name: locale.download })).toBeVisible()
    await expect(saved.getByText(new RegExp(`PLN/${locale.period} vs .*PLN/${locale.period}`))).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await saved.getByRole('button', { name: new RegExp(`^${locale.remove}:`) }).click()
    const deleteDialog = page.getByRole('dialog')
    await expect(deleteDialog.locator('[lang]')).toHaveAttribute('lang', locale.htmlLang)
    expect(await deleteDialog.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320)
    await deleteDialog.getByRole('button', { name: locale.remove }).click()
    await expect(saved.getByRole('listitem')).toHaveCount(0)
  })
}
