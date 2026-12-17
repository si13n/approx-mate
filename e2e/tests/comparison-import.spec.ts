import { readFile } from 'node:fs/promises'
import { expect, test } from '../fixtures/app.fixture'

const offer = {
  amount: '20000', currency: 'PLN', period: 'month', contract: 'B2B',
  paidDaysPerMonth: 20, paidLeave: '', unbilledDays: '0',
}
function snapshot(id: string, amount = '17000') {
  return { id, savedAt: 1765000000000, offers: { A: offer, B: { ...offer, contract: 'UoP', amount } } }
}
function jsonFile(comparisons: unknown[], version = 1) {
  return { name: 'compare.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version, comparisons })) }
}

test('previews a downloaded comparison, confirms once and restores it after reload', async ({ page, browser }) => {
  await page.goto('/compare')
  await page.getByRole('spinbutton', { name: 'Invoice amount excl. VAT' }).fill('20000')
  await page.getByRole('spinbutton', { name: 'Gross amount' }).fill('17000')
  await page.getByRole('button', { name: 'Save comparison' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download JSON' }).click()
  const file = await download
  const backup = { name: file.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await file.path()) }

  const context = await browser.newContext()
  try {
    const restored = await context.newPage()
    await restored.route('https://www.googletagmanager.com/**', route => route.abort())
    await restored.goto(new URL('/compare', page.url()).href)
    const saved = restored.getByRole('region', { name: 'Saved comparisons' })
    const start = saved.getByRole('button', { name: 'Import JSON' })
    await start.focus()
    await restored.keyboard.press('Enter')
    const dialog = restored.getByRole('dialog', { name: 'Import JSON' })
    const input = dialog.getByLabel('Comparison file')
    const confirm = dialog.getByRole('button', { name: 'Import comparisons' })
    await expect(dialog.getByRole('button', { name: 'Choose file' })).toBeFocused()
    await input.setInputFiles(backup)
    await expect(dialog.getByRole('status')).toContainText(/Ready to add\s*1/)
    await restored.keyboard.press('Escape')
    await expect(start).toBeFocused()
    await expect(saved.getByRole('listitem')).toHaveCount(0)

    await start.click()
    await input.setInputFiles(backup)
    await expect(confirm).toBeEnabled()
    await confirm.focus()
    await restored.keyboard.press('Enter')
    await expect(saved.getByRole('status')).toHaveText('Comparisons imported: 1.')
    const comparisonEvents = await restored.evaluate(() => (window.dataLayer ?? [])
      .map(event => Array.from(event as ArrayLike<unknown>))
      .filter(([type, name]) => type === 'event' && typeof name === 'string' && name.startsWith('comparison_')))
    expect(comparisonEvents).toEqual([])
    await expect(start).toBeFocused()
    await expect(restored.getByRole('spinbutton', { name: 'Gross amount' })).toBeEmpty()
    await restored.reload()
    await expect(saved.getByRole('listitem')).toHaveCount(1)
    await start.click()
    await input.setInputFiles(backup)
    await expect(dialog).toContainText('This file has no new comparisons.')
    await expect(confirm).toBeDisabled()
    await restored.keyboard.press('Escape')
    await saved.getByRole('button', { name: /^Open: 20,000 PLN/ }).click()
    await expect(restored.getByRole('spinbutton', { name: 'Gross amount' })).toHaveValue('17000')
  } finally {
    await context.close()
  }
})

test('rejects bad files and retries a partial write without replacing saved IDs', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem
    let shouldFail = true
    Storage.prototype.setItem = function (key, value) {
      if (shouldFail && key === 'approxmate.savedComparison.second') {
        shouldFail = false
        throw new DOMException('Storage full', 'QuotaExceededError')
      }
      write.call(this, key, value)
    }
  })
  await page.goto('/compare')
  const saved = page.getByRole('region', { name: 'Saved comparisons' })
  const start = saved.getByRole('button', { name: 'Import JSON' })
  await start.click()
  const dialog = page.getByRole('dialog', { name: 'Import JSON' })
  const input = dialog.getByLabel('Comparison file')
  const confirm = dialog.getByRole('button', { name: 'Import comparisons' })
  await input.setInputFiles(jsonFile([], 9))
  await expect(dialog.getByRole('alert')).toContainText('unsupported version')
  const broken = snapshot('broken')
  broken.offers.B.amount = '-1'
  await input.setInputFiles(jsonFile([snapshot('first'), broken]))
  await expect(dialog.getByRole('alert')).toContainText('two valid offers')
  await expect(confirm).toBeDisabled()
  await input.setInputFiles(jsonFile([snapshot('first'), snapshot('first', '99999'), snapshot('second', '18000')]))
  await expect(dialog.getByRole('status')).toContainText(/Ready to add\s*2/)
  await expect(dialog.getByRole('status')).toContainText(/Duplicate entries\s*1/)
  await confirm.click()
  await expect(dialog.getByRole('alert')).toContainText('Couldn’t finish importing')
  await expect(dialog.getByRole('status')).toContainText(/Ready to add\s*1/)
  await confirm.click()
  await expect(saved.getByRole('status')).toHaveText('Comparisons imported: 1.')
  await expect(saved.getByRole('listitem')).toHaveCount(2)
  await expect(saved).toContainText('17,000 PLN/month')
  await expect(saved).not.toContainText('99,999')
})

for (const locale of [
  { lang: 'pl', importLabel: 'Importuj JSON', file: 'Plik z porównaniami', confirm: 'Importuj porównania' },
  { lang: 'ua', importLabel: 'Імпортувати JSON', file: 'Файл порівнянь', confirm: 'Імпортувати порівняння' },
]) {
  test(`shows the import preview and confirmation at 320 px in ${locale.lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await page.addInitScript(lang => localStorage.setItem('approxmate.language', lang), locale.lang)
    await page.goto('/compare')
    const start = page.getByRole('button', { name: locale.importLabel })
    await start.click()
    const dialog = page.getByRole('dialog', { name: locale.importLabel })
    await dialog.getByLabel(locale.file).setInputFiles(jsonFile([snapshot('test-entry')]))
    const confirm = dialog.getByRole('button', { name: locale.confirm })
    await expect(confirm).toBeEnabled()
    expect(await dialog.evaluate(element => element.scrollWidth)).toBe(await dialog.evaluate(element => element.clientWidth))
    await confirm.click()
    await expect(start).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}
