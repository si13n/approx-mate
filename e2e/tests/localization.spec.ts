import { expect, test } from '../fixtures/app.fixture'

const locales = [
  {
    code: 'pl', documentLang: 'pl',
    home: 'Sprawdź, ile naprawdę warta jest oferta.',
    compare: 'Porównaj oferty', tax: 'Edytuj profil',
    about: 'Decyzje zawodowe są trudne. Liczby mogą być proste.',
    how: 'Od oferty do decyzji w kilka minut.',
    sample: 'Zobacz przykładową analizę', role: 'Starszy kierownik zespołu inżynieryjnego',
    recommended: 'Sprawdź też', nav: 'Otwórz menu', feedback: 'Prześlij opinię',
  },
  {
    code: 'ua', documentLang: 'uk',
    home: 'Дізнайтеся, скільки насправді варта пропозиція.',
    compare: 'Порівняти пропозиції', tax: 'Редагувати профіль',
    about: 'Кар’єрні рішення складні. Цифри можуть бути простими.',
    how: 'Від вакансії до рішення за кілька хвилин.',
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

for (const [width, expected] of [[390, '32px'], [1440, '48px']] as const) {
  test(`shares the hero typography and icon placement at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/compare', '/job-xray', '/how-it-works', '/about']) {
      await page.goto(path)
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toHaveCSS('font-size', expected)
      await expect(heading).toHaveCSS('font-weight', '600')
      await expect(heading).toHaveCSS('font-family', /Manrope/)
      expect(await heading.evaluate((element) => element.parentElement?.previousElementSibling?.querySelector('img')?.complete)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  })
}
