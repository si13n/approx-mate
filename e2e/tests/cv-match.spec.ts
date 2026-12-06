import { expect, test } from '../fixtures/app.fixture'
import { richJobFixture } from '../../worker/jobAnalysisFixtures'
import { MAX_CV_LENGTH } from '../../src/lib/cvMatch'

const requirements = { required: ['Playwright', 'Kubernetes', 'Polish B2'], preferred: ['Accessibility testing'] }
const analysis = {
  ...richJobFixture.expected,
  details: { ...richJobFixture.expected.details, ...requirements },
}
const cv = 'Wrote Playwright tests. Containerized services with Docker.'
const result = { matches: [
  { requirementIndex: 0, status: 'confirmed', evidence: 'Wrote Playwright tests.' },
  { requirementIndex: 1, status: 'related', evidence: 'Containerized services with Docker.' },
  { requirementIndex: 2, status: 'not_shown', evidence: '' },
  { requirementIndex: 3, status: 'not_shown', evidence: '' },
] }

test('matches a pasted CV on mobile, keeps it through a timeout, and clears the completed result', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis } }))
  let calls = 0
  await page.route('**/api/cv-match', (route) => {
    expect(route.request().postDataJSON()).toEqual({ cv, requirements })
    calls++
    return calls === 1
      ? route.fulfill({ status: 504, json: { error: 'AI_TIMEOUT' } })
      : route.fulfill({ json: result })
  })

  await jobXRayPage.goto()
  const trigger = page.getByText('Check my fit', { exact: true })
  await page.getByRole('button', { name: 'View sample analysis' }).click()
  await expect(trigger).toHaveCount(0)
  await jobXRayPage.submitVacancy(richJobFixture.vacancy)
  await trigger.click()
  const panel = page.locator('details').filter({ has: trigger })
  const input = panel.getByLabel('Paste your CV as text')
  const submit = panel.getByRole('button', { name: 'Compare CV' })
  await expect(input).toHaveAccessibleDescription(/OpenAI/)
  await expect(submit).toBeDisabled()
  const tooLong = 'x'.repeat(MAX_CV_LENGTH + 1)
  await input.fill(tooLong)
  await expect(input).toHaveValue(tooLong)
  await expect(panel.getByRole('alert')).toHaveText('Shorten your CV to 16,000 characters or fewer.')
  await expect(submit).toBeDisabled()
  await input.fill(cv)
  await submit.click()
  await expect(panel.getByRole('alert')).toHaveText('The match took too long. Try again.')
  await expect(input).toHaveValue(cv)
  await panel.getByRole('button', { name: 'Try again' }).click()

  await expect(panel.getByRole('heading', { name: 'CV match', exact: true })).toBeFocused()
  await expect(panel.getByText('Confirmed in CV', { exact: true })).toBeVisible()
  await expect(panel.getByText('Related experience', { exact: true })).toBeVisible()
  await expect(panel.getByText('Wrote Playwright tests.', { exact: true })).toBeVisible()
  await expect(panel.getByText('Not shown in CV', { exact: true })).toHaveCount(2)
  await expect(panel.getByText('What experience would you accept for “Kubernetes”?')).toBeVisible()
  await expect(page).toHaveURL(/\/job-xray$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  const storage = await page.evaluate(() => JSON.stringify([Object.values(localStorage), Object.values(sessionStorage)]))
  expect(storage).not.toContain('Wrote Playwright tests.')
  expect(storage).not.toContain('Containerized services with Docker.')
  await panel.getByRole('button', { name: 'Clear match' }).click()
  await expect(input).toBeEmpty()
  await expect(panel.getByText('Wrote Playwright tests.', { exact: true })).toHaveCount(0)
  await expect(input).toBeFocused()
})

test('clears a pending match and keeps a late response out of the result', async ({ page, jobXRayPage }) => {
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis } }))
  let markStarted = () => {}
  const started = new Promise<void>((resolve) => { markStarted = resolve })
  let respond = () => {}
  const hold = new Promise<void>((resolve) => { respond = resolve })
  let markFinished = () => {}
  const finished = new Promise<void>((resolve) => { markFinished = resolve })
  await page.route('**/api/cv-match', async (route) => {
    markStarted()
    await hold
    await route.fulfill({ json: result }).catch(() => undefined)
    markFinished()
  })

  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(richJobFixture.vacancy)
  await page.getByText('Check my fit', { exact: true }).click()
  const input = page.getByLabel('Paste your CV as text')
  await input.fill(cv)
  await page.getByRole('button', { name: 'Compare CV' }).click()
  await expect(page.getByRole('status')).toHaveText('Comparing your CV with the job requirements…')
  await started
  await page.getByRole('button', { name: 'Clear CV' }).click()
  respond()
  await finished
  await expect(input).toBeEmpty()
  await expect(page.getByRole('heading', { name: 'CV match', exact: true })).toHaveCount(0)
})

for (const { lang, analyze, trigger, input, submit, title, confirmed } of [
  { lang: 'pl', analyze: 'Analizuj ofertę', trigger: 'Sprawdź dopasowanie', input: 'Wklej treść swojego CV', submit: 'Porównaj CV', title: 'Dopasowanie CV', confirmed: 'Potwierdzone w CV' },
  { lang: 'ua', analyze: 'Аналізувати пропозицію', trigger: 'Перевірити відповідність', input: 'Вставте текст свого резюме', submit: 'Порівняти резюме', title: 'Відповідність резюме', confirmed: 'Підтверджено в резюме' },
]) {
  test(`localizes the CV match flow in ${lang}`, async ({ page, jobXRayPage }) => {
    await page.addInitScript((locale) => localStorage.setItem('approxmate.language', locale), lang)
    await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis } }))
    await page.route('**/api/cv-match', (route) => route.fulfill({ json: result }))
    await jobXRayPage.goto()
    await page.getByRole('textbox').fill(richJobFixture.vacancy)
    await page.getByRole('button', { name: analyze }).click()
    await page.getByText(trigger, { exact: true }).click()
    await page.getByLabel(input).fill(cv)
    await page.getByRole('button', { name: submit }).click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.getByText(confirmed, { exact: true })).toBeVisible()
  })
}
