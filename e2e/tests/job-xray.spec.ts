import { readFile } from 'node:fs/promises'
import { jobXRayCopy } from '../../src/i18n/jobXRay'
import { expect, test } from '../fixtures/app.fixture'
import { richJobFixture } from '../../worker/jobAnalysisFixtures'

test('opens with an empty result and shows the sample only on demand', async ({ jobXRayPage, page }) => {
  let analysisRequests = 0
  await page.route('**/api/job-analysis', (route) => {
    analysisRequests++
    return route.abort()
  })

  await jobXRayPage.goto()
  await expect(jobXRayPage.heading).toContainText('See the whole offer')
  await expect(jobXRayPage.vacancyInput).toBeEmpty()
  await expect(jobXRayPage.analyzeButton).toBeDisabled()
  const example = page.getByRole('heading', { name: 'Senior Engineering Manager' })
  await expect(example).toHaveCount(0)

  await page.getByRole('button', { name: 'View sample analysis' }).click()
  await expect(page.getByText('Example result', { exact: true })).toBeVisible()
  await expect(example).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create share card' })).toHaveCount(0)
  await expect(jobXRayPage.vacancyInput).toBeEmpty()
  await page.getByRole('button', { name: 'Hide sample analysis' }).click()
  await expect(example).toHaveCount(0)
  expect(analysisRequests).toBe(0)
})

test('preserves the pasted vacancy through loading, failure, and retry on mobile', async ({ jobXRayPage, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const vacancy = 'Senior QA Engineer\nUoP, hybrid in Kraków.\n14 000 PLN gross per month.\n18 000 PLN gross per month.'
  const postedInputs: unknown[] = []
  let finishFirst = () => {}
  const firstResponse = new Promise<void>((resolve) => { finishFirst = resolve })
  await page.route('**/api/job-analysis', async (route) => {
    postedInputs.push(route.request().postDataJSON())
    if (postedInputs.length === 1) {
      await firstResponse
      await route.fulfill({ status: 504, json: { error: 'AI_TIMEOUT' } })
      return
    }
    await route.fulfill({
      json: {
        analysis: {
          title: { status: 'present', evidence: ['Senior QA Engineer'] },
          company: { status: 'not_mentioned', evidence: [] },
          salary: { status: 'conflict', evidence: ['14 000 PLN gross per month', '18 000 PLN gross per month'] },
          contract: { status: 'present', evidence: ['UoP'] },
          workMode: { status: 'present', evidence: ['hybrid in Kraków'] },
          location: { status: 'present', evidence: ['Kraków'] },
        },
      },
    })
  })

  await jobXRayPage.goto()
  await expect(jobXRayPage.vacancyInput).toHaveAttribute('rows', '1')
  expect((await jobXRayPage.vacancyInput.boundingBox())?.height).toBe((await jobXRayPage.analyzeButton.boundingBox())?.height)
  await jobXRayPage.submitVacancy(vacancy)
  await expect(page.getByRole('status')).toHaveText('Analyzing the vacancy…')
  await expect(jobXRayPage.analyzeButton).toBeDisabled()
  await expect(jobXRayPage.vacancyInput).toHaveValue(vacancy)

  finishFirst()
  await expect(page.getByRole('alert')).toContainText('took too long')
  await expect(jobXRayPage.vacancyInput).toHaveValue(vacancy)
  await page.getByRole('button', { name: 'Try again' }).click()

  await expect(page.getByRole('heading', { name: 'Senior QA Engineer' })).toBeVisible()
  await expect(page.getByText('Conflicting terms')).toBeVisible()
  await expect(page.getByText('14 000 PLN gross per month', { exact: true })).toBeVisible()
  await expect(page.getByText('18 000 PLN gross per month', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: "Clarify with the recruiter" })).toHaveCount(0)
  await expect(page).toHaveURL(/\/job-xray$/)
  expect(postedInputs).toEqual([
    { input: { kind: 'text', value: vacancy } },
    { input: { kind: 'text', value: vacancy } },
  ])
})

test('keeps the URL and makes it easy to paste text when the source cannot be read', async ({ jobXRayPage, page }) => {
  const link = 'https://www.pracuj.pl/praca/qa-engineer,oferta,123'
  await page.route('**/api/job-analysis', (route) => {
    expect(route.request().postDataJSON()).toEqual({ input: { kind: 'url', value: link } })
    return route.fulfill({ status: 422, json: { error: 'JOB_SOURCE_RESTRICTED', sourceUrl: link } })
  })

  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(link)
  await expect(page.getByRole('alert')).toContainText('The job site limits automatic access')
  await expect(page.getByRole('link', { name: 'View original offer' })).toHaveAttribute('href', link)
  await expect(jobXRayPage.vacancyInput).toHaveValue(link)
  await page.getByRole('button', { name: 'Use vacancy text instead' }).click()
  await expect(jobXRayPage.vacancyInput).toBeFocused()
  expect(await jobXRayPage.vacancyInput.evaluate((field: HTMLTextAreaElement) => [field.selectionStart, field.selectionEnd])).toEqual([0, link.length])
})

const analysis = {
  title: { status: 'present', evidence: ['Senior QA Engineer'] },
  company: { status: 'not_mentioned', evidence: [] },
  salary: { status: 'present', evidence: ['14 000–18 000 PLN gross per month'] },
  contract: { status: 'present', evidence: ['UoP'] },
  workMode: { status: 'present', evidence: ['Hybrid'] },
  location: { status: 'present', evidence: ['Kraków'] },
}

test('requires an explicit range choice and preserves the other Compare offer on mobile', async ({ jobXRayPage, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/compare')
  const offerA = page.getByRole('group', { name: 'Offer A' })
  await offerA.getByLabel(/Invoice/).fill('23000')
  await offerA.getByLabel(/Unbilled days/).fill('12')

  const url = 'https://www.pracuj.pl/praca/qa-engineer,oferta,123'
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis, sourceUrl: url } }))
  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(url)
  await expect(page.getByRole('link', { name: 'View original offer' })).toHaveAttribute('href', url)
  await page.getByRole('button', { name: 'Use salary' }).click()
  const lower = page.getByRole('button', { name: '14,000', exact: true })
  const upper = page.getByRole('button', { name: '18,000', exact: true })
  const compare = page.getByRole('button', { name: 'Use as Offer B' })
  await expect(lower).toBeVisible()
  await expect(upper).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Amount', exact: true })).toBeEmpty()
  await expect(compare).toBeDisabled()
  await upper.click()
  await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('PLN')
  await page.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('month')
  await page.getByRole('combobox', { name: 'Contract', exact: true }).selectOption('UoP')
  await expect(compare).toBeDisabled()
  await page.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('gross')
  await compare.click()

  await expect(page).toHaveURL(/\/compare$/)
  await expect(offerA.getByLabel(/Invoice/)).toHaveValue('23000')
  await expect(offerA.getByLabel(/Unbilled days/)).toHaveValue('12')
  const offerB = page.getByRole('group', { name: 'Offer B' })
  await expect(offerB.getByLabel(/Gross/)).toHaveValue('18000')
  await expect(offerB.getByLabel('Contract')).toHaveValue('UoP')
  await page.reload()
  await expect(offerA.getByLabel(/Invoice/)).toHaveValue('23000')
  await expect(offerB.getByLabel(/Gross/)).toHaveValue('18000')
})

test('sends take-home pay and the confirmed daily period to Calculator only', async ({ jobXRayPage, page }) => {
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis } }))
  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy('Senior QA Engineer with compensation to be clarified.')
  await page.getByRole('button', { name: 'Use salary' }).click()
  await page.getByRole('spinbutton', { name: 'Amount', exact: true }).fill('560')
  await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('EUR')
  await page.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('day')
  await page.getByRole('combobox', { name: 'Contract', exact: true }).selectOption('B2B')
  await page.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('net')
  await page.getByLabel('Paid days per month').fill('18')
  await expect(page.getByRole('button', { name: 'Use as Offer A' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Use as Offer B' })).toBeDisabled()
  await page.getByRole('button', { name: 'Open Calculator', exact: true }).click()

  await expect(page).toHaveURL(/\/calculator$/)
  await expect(page.getByText('Contract confirmed in Job X-Ray B2B')).toBeVisible()
  await expect(page.getByRole('heading', { name: /To take home.*560.*day/i })).toBeVisible()
  await expect(page.getByText(/18 paid days/)).toBeVisible()
})

test('shows a grounded expanded result and its score breakdown on mobile', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: richJobFixture.expected } }))
  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(richJobFixture.vacancy)
  const score = page.getByRole('region', { name: 'Offer Score' })
  await expect(score).toContainText(/100\s*\/ 100 · Very clear/)
  await score.getByText('Score breakdown').press('Enter')
  await expect(score.getByText('Score breakdown')).toBeFocused()
  await expect(score.getByText('Role and requirements')).toBeVisible()
  await expect(score.getByText('25 / 25')).toBeVisible()
  const qualifications = page.getByRole('region', { name: 'Skills and qualifications' })
  await expect(qualifications.getByRole('heading', { name: 'Required' })).toBeVisible()
  await expect(qualifications.getByText(/Required: Playwright/)).toBeVisible()
  await expect(qualifications.getByRole('heading', { name: 'Nice to have' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Benefits' })).toContainText('Private medical insurance')
  await expect(page.getByRole('region', { name: 'Conditions to review' })).toContainText('On-call rotation')
  await expect(page.getByText('Confirm compensation')).toHaveCount(0)
  const salary = page.getByRole('button', { name: 'Use salary' })
  await salary.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(salary).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

  await page.setViewportSize({ width: 1440, height: 900 })
  const scoreBox = (await score.boundingBox())!
  const overview = page.getByRole('region', { name: 'At a glance', exact: true })
  await expect(overview.getByRole('heading', { name: 'Clearly stated' })).toBeVisible()
  await expect(overview).toContainText('16,000–20,000 PLN gross per month')
  await expect(overview).toContainText('Private medical insurance')
  await expect(overview.getByRole('heading', { name: 'To clarify' })).toHaveCount(0)
  const overviewBox = (await overview.boundingBox())!
  const shareBox = (await page.getByRole('button', { name: 'Create share card' }).boundingBox())!
  expect(scoreBox.x).toBeLessThan(overviewBox.x)
  expect(overviewBox.x).toBeLessThan(shareBox.x)
  for (const box of [scoreBox, overviewBox]) {
    expect(box.y).toBe(shareBox.y)
    expect(box.height).toBe(shareBox.height)
    expect(box.width).toBeCloseTo(shareBox.width, 0)
  }
  const source = (await jobXRayPage.vacancyInput.boundingBox())!
  const analyze = (await jobXRayPage.analyzeButton.boundingBox())!
  expect(source.y).toBe(analyze.y)
  expect(source.height).toBe(analyze.height)
})

for (const locale of [
  { lang: 'en', analyze: 'Analyze offer', summary: 'At a glance', stated: 'Clearly stated', clarify: 'To clarify', pay: 'Pay details', mode: 'Work mode', hours: 'Hours and schedule', ambiguous: 'Unclear', conflict: 'Conflicting terms', missing: 'Not found', questions: 'Questions for the recruiter' },
  { lang: 'pl', analyze: 'Analizuj ofertę', summary: 'W skrócie', stated: 'Jasno określono', clarify: 'Do wyjaśnienia', pay: 'Szczegóły wynagrodzenia', mode: 'Tryb pracy', hours: 'Godziny i grafik', ambiguous: 'Niejasne', conflict: 'Sprzeczne warunki', missing: 'Nie znaleziono', questions: 'Pytania do rekrutera' },
  { lang: 'ua', analyze: 'Аналізувати пропозицію', summary: 'Коротко про вакансію', stated: 'Чітко зазначено', clarify: 'Потребує уточнення', pay: 'Деталі оплати', mode: 'Формат роботи', hours: 'Години й графік', ambiguous: 'Неясно', conflict: 'Суперечливі умови', missing: 'Не знайдено', questions: 'Запитання рекрутеру' },
] as const) {
  test(`summarizes stated and unresolved terms at 320 px in ${locale.lang}`, async ({ page, jobXRayPage }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await page.addInitScript(lang => localStorage.setItem('approxmate.language', lang), locale.lang)
    const sample = richJobFixture.expected
    await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: {
      ...sample,
      salary: { status: 'ambiguous', evidence: ['Compensation is negotiable'] },
      workMode: { status: 'conflict', evidence: ['Fully remote', 'On-site only'] },
      details: { ...sample.details, facts: { ...sample.details.facts, hours: { status: 'not_mentioned', evidence: [] } } },
    } } }))
    await jobXRayPage.goto()
    await page.getByLabel(jobXRayCopy[locale.lang].placeholder, { exact: true })
      .fill('UoP contract in Kraków. Compensation is negotiable. Fully remote. On-site only. Private medical insurance.')
    await page.getByRole('button', { name: locale.analyze, exact: true }).press('Enter')
    const overview = page.getByRole('region', { name: locale.summary, exact: true })
    await expect(overview.getByRole('heading', { name: locale.stated, exact: true })).toBeVisible()
    await expect(overview.getByRole('heading', { name: locale.clarify, exact: true })).toBeVisible()
    await expect(overview.getByRole('listitem')).toHaveText(['UoP contract', 'Kraków', 'Private medical insurance'])
    for (const [label, status] of [[locale.pay, locale.ambiguous], [locale.mode, locale.conflict], [locale.hours, locale.missing]]) {
      const term = overview.getByText(label, { exact: true })
      await expect(term.locator('..').getByText(status, { exact: true })).toBeVisible()
    }
    await expect(page.getByRole('region', { name: locale.questions }).getByRole('listitem')).toHaveCount(3)
    const offer = jobXRayCopy[locale.lang].offer
    const action = page.getByRole('button', { name: offer.heading, exact: true })
    await action.press('Enter')
    const dialog = page.getByRole('dialog', { name: offer.heading })
    await expect(dialog.getByRole('spinbutton')).toBeEmpty()
    await expect(dialog.getByRole('button', { name: offer.calculator })).toBeDisabled()
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(action).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}

test('previews and downloads a private PNG on mobile with parameter-free events', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const sourceUrl = 'https://www.pracuj.pl/praca/qa-engineer,oferta,123'
  await page.route('https://www.googletagmanager.com/**', (route) => route.abort())
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: richJobFixture.expected, sourceUrl } }))
  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(sourceUrl)
  await expect(page.getByRole('link', { name: 'View original offer' })).toHaveAttribute('href', sourceUrl)

  const trigger = page.getByRole('button', { name: 'Create share card' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Job X-Ray share card' })
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
  const preview = dialog.getByRole('img')
  await expect(preview).toHaveAccessibleName(
    'ApproxMate Job X-Ray. Offer Score 100 / 100. Very clear. Measures how clear, complete and consistent the vacancy is. Work mode — Stated. Contract — Stated. Hiring process — Stated. approxmate.me/job-xray',
  )
  await expect(preview).toHaveJSProperty('naturalWidth', 1080)
  const link = dialog.getByRole('link', { name: 'Download PNG' })
  await expect(link).toHaveAttribute('href', await preview.getAttribute('src') ?? '')
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  expect(download.suggestedFilename()).toBe('approxmate-job-xray.png')
  const png = await readFile(await download.path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page).toHaveURL(/\/job-xray$/)
  const events = await page.evaluate(() => (window.dataLayer ?? [])
    .map((event) => Array.from(event as ArrayLike<unknown>))
    .filter(([type, name]) => type === 'event' && typeof name === 'string' && name.startsWith('job_xray_')))
  expect(events).toEqual([
    ['event', 'job_xray_analysis_completed'],
    ['event', 'job_xray_card_preview_opened'],
    ['event', 'job_xray_card_download_requested'],
  ])
})

for (const { lang, analyze, trigger, title, download, score } of [
  { lang: 'pl', analyze: 'Analizuj ofertę', trigger: 'Utwórz grafikę do udostępnienia', title: 'Grafika z wynikiem Job X-Ray', download: 'Pobierz PNG', score: 'Ocena oferty' },
  { lang: 'ua', analyze: 'Аналізувати пропозицію', trigger: 'Створити картку для поширення', title: 'Картка з результатом Job X-Ray', download: 'Завантажити PNG', score: 'Оцінка пропозиції' },
]) {
  test(`localizes the Job X-Ray image and download controls in ${lang}`, async ({ page, jobXRayPage }) => {
    await page.addInitScript((language) => localStorage.setItem('approxmate.language', language), lang)
    await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: richJobFixture.expected } }))
    await jobXRayPage.goto()
    await page.getByRole('textbox').fill(richJobFixture.vacancy)
    await page.getByRole('button', { name: analyze }).click()
    await page.getByRole('button', { name: trigger }).click()
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog.getByRole('img')).toHaveAccessibleName(new RegExp(score))
    await expect(dialog.getByRole('link', { name: download })).toBeVisible()
  })
}
