import { expect, test } from '../fixtures/app.fixture'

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
  await expect(page.getByRole('heading', { name: 'Clarify with the recruiter' })).toBeVisible()
  await expect(page).toHaveURL(/\/job-xray$/)
  expect(postedInputs).toEqual([
    { input: { kind: 'text', value: vacancy } },
    { input: { kind: 'text', value: vacancy } },
  ])
})

test('asks the user to paste vacancy text when given a link', async ({ jobXRayPage, page }) => {
  const link = 'https://example.com/jobs/123'
  let posted = false
  await page.route('**/api/job-analysis', (route) => {
    posted = true
    return route.abort()
  })

  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(link)
  await expect(page.getByRole('alert')).toHaveText('Paste the job description instead of the link.')
  await expect(jobXRayPage.vacancyInput).toHaveValue(link)
  expect(posted).toBe(false)
})
