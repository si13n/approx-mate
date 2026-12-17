import { expect, test } from '../fixtures/app.fixture'

const locales = [
  {
    code: 'pl', documentLang: 'pl',
    home: 'Sprawdź, ile naprawdę warta jest oferta.',
    compare: 'Porównaj oferty', tax: 'Edytuj profil',
    about: 'ApproxMate rozwijany otwarcie',
    how: 'Jak działa ApproxMate',
    sample: 'Zobacz przykładową analizę', role: 'Starszy kierownik zespołu inżynieryjnego',
    recommended: 'Sprawdź też', nav: 'Otwórz menu', feedback: 'Prześlij opinię',
  },
  {
    code: 'ua', documentLang: 'uk',
    home: 'Дізнайтеся, скільки насправді варта пропозиція.',
    compare: 'Порівняти пропозиції', tax: 'Редагувати профіль',
    about: 'ApproxMate — відкритий проєкт',
    how: 'Як працює ApproxMate',
    sample: 'Переглянути приклад аналізу', role: 'Старший керівник інженерної команди',
    recommended: 'Спробуйте також', nav: 'Відкрити меню', feedback: 'Надіслати відгук',
  },
]

for (const copy of locales) {
  test(`keeps ${copy.code} across the public pages and translates the Job X-Ray sample`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByRole('combobox', { name: 'Language' }).selectOption(copy.code)
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toHaveText(copy.home)
    await expect(page.locator('html')).toHaveAttribute('lang', copy.documentLang)
    await expect(page.getByRole('button', { name: copy.nav })).toBeVisible()
    await expect(page.getByRole('link', { name: copy.feedback })).toBeVisible()

    await page.goto('/calculator')
    await expect(heading).toHaveText(copy.code === 'pl' ? 'Kalkulator' : 'Калькулятор')
    await page.goto('/compare')
    await expect(heading).toHaveText(copy.compare)
    await expect(page.getByRole('button', { name: copy.tax })).toBeVisible()
    await page.goto('/about')
    await expect(heading).toHaveText(copy.about)
    await page.goto('/how-it-works')
    await expect(heading).toHaveText(copy.how)
    await page.goto('/job-xray')
    await page.getByRole('button', { name: copy.sample }).click()
    await expect(page.getByRole('heading', { name: copy.role })).toBeVisible()
    const actions = page.getByRole('region', { name: copy.recommended })
    await expect(actions.locator('a[href="/calculator"]')).toBeVisible()
    await actions.locator('a[href="/calculator"]').click()
    await expect(page.getByRole('button', { name: copy.tax })).toBeVisible()
    await expect(page.locator('#language-select')).toHaveValue(copy.code)
  })
}

test('takes a decimal comma in the Polish calculator', async ({ page }) => {
  await page.goto('/calculator')
  await page.getByRole('combobox', { name: 'Language' }).selectOption('pl')
  await page.getByText('Ile mi zaoferowano', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Waluta', exact: true }).selectOption('PLN')
  await page.getByRole('combobox', { name: 'Okres wynagrodzenia' }).selectOption('day')
  const amount = page.getByRole('textbox', { name: 'Kwota', exact: true })
  await amount.fill('200,50')
  await expect(amount).toHaveValue('200,50')
  await expect(page.getByRole('heading', { name: /Oferowane brutto 200,50\s+PLN/ })).toBeVisible()
})

for (const width of [320, 390, 768, 1440, 1680]) {
  test(`aligns the five page layouts and hero metrics at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    let reference: { x: number; y: number; width: number } | undefined
    for (const path of ['/calculator', '/compare', '/job-xray', '/how-it-works', '/about']) {
      await page.goto(path)
      const main = page.getByRole('main')
      const heading = main.getByRole('heading', { level: 1 })
      const hero = main.locator(':scope > :first-child')
      const next = main.locator(':scope > :nth-child(2)')
      await expect(heading).toBeVisible()
      await expect(heading).toHaveCSS('font-size', width >= 1200 ? '48px' : '32px')
      await expect(heading).toHaveCSS('font-weight', '600')
      await expect(heading).toHaveCSS('font-family', /Manrope/)
      await expect(hero).toHaveCSS('column-gap', '12px')
      const icon = hero.locator('img')
      await expect(icon).toHaveJSProperty('complete', true)
      const iconSize = width >= 1200 ? 56 : 44
      const box = (await hero.boundingBox())!
      expect(await icon.locator('..').boundingBox()).toMatchObject({ x: box.x, y: box.y, width: iconSize, height: iconSize })
      const brand = (await page.locator('header a[href="/"]').boundingBox())!
      const actions = (await page.locator('#language-select').locator('..').boundingBox())!
      expect(brand.x, path).toBeCloseTo(box.x, 0)
      expect(actions.x + actions.width, path).toBeCloseTo(box.x + box.width, 0)
      const subsequent = (await next.boundingBox())!
      const geometry = { x: box.x, y: box.y, width: box.width }
      reference ??= geometry
      expect(geometry, path).toEqual(reference)
      expect(subsequent.x, path).toBe(box.x)
      expect(subsequent.width, path).toBeLessThanOrEqual(box.width)
      const firstContent = path === '/about' || path === '/how-it-works' ? main.locator(':scope > section').first() : next
      expect(await firstContent.boundingBox(), path).toMatchObject({ x: box.x, width: box.width })
      if (width >= 1200) expect(box.height, path).toBe(iconSize)
      expect(subsequent.y - (box.y + box.height), path).toBeCloseTo(16, 0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  })
}
