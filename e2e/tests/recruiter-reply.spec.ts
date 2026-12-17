import { expect, test } from '../fixtures/app.fixture'
import { richJobFixture } from '../../worker/jobAnalysisFixtures'

const fullOffer = richJobFixture.expected
const missingPay = { status: 'not_mentioned' as const, evidence: [] }
const withoutSalary = {
  ...fullOffer,
  salary: missingPay,
  details: { ...fullOffer.details, facts: {
    ...fullOffer.details.facts, salaryBasis: missingPay, salaryCurrencyPeriod: missingPay,
  } },
}

test('clarifies missing pay and copies an edited draft after clipboard failure on mobile', async ({ page, jobXRayPage }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: withoutSalary } }))
  const copied: string[] = []
  await page.exposeFunction('recordCopy', (text: string) => copied.push(text))
  await page.addInitScript(() => {
    let attempts = 0
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => {
      if (++attempts === 1) throw new Error('Clipboard blocked')
      await (window as unknown as { recordCopy: (value: string) => Promise<number> }).recordCopy(text)
    } } })
  })

  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy('Senior QA Engineer. UoP contract. Compensation is discussed with the recruiter.')
  const recruiter = page.getByRole('region', { name: 'Questions for the recruiter' })
  await expect(recruiter.getByRole('listitem')).toContainText(/pay range/i)
  const reply = recruiter.locator('summary')
  await expect(reply).toHaveText('Draft a reply')
  await expect(recruiter.getByRole('button', { name: 'Generate draft' })).toBeHidden()
  await reply.focus()
  await page.keyboard.press('Enter')
  await recruiter.getByRole('button', { name: 'Generate draft' }).click()

  const draft = page.getByRole('textbox', { name: 'Message to recruiter' })
  await expect(draft).toBeFocused()
  await expect(draft).toHaveValue(/compensation range.*currency and pay period.*gross pay/s)
  const edited = 'Thanks for the details. Could you share the salary range for this role?'
  await draft.fill(edited)
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('copy the message manually')
  await expect(draft).toHaveValue(edited)
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Copied!')
  expect(copied).toEqual([edited])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('keeps the range intact and includes only explicitly confirmed terms in negotiation', async ({ page, jobXRayPage }) => {
  await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: fullOffer } }))
  await jobXRayPage.goto()
  await jobXRayPage.submitVacancy(richJobFixture.vacancy)
  const confirmationTrigger = page.getByRole('button', { name: 'Use salary' })
  const confirmation = page.getByRole('dialog', { name: 'Use salary' })
  const replyTrigger = page.getByText('Draft a reply', { exact: true })
  const reply = page.locator('details').filter({ has: replyTrigger })
  const draft = reply.getByRole('textbox', { name: 'Message to recruiter' })
  const generate = reply.getByRole('button', { name: 'Generate draft' })

  await replyTrigger.click()
  await generate.click()
  await expect(draft).toHaveValue(/advertised range of 16,000–20,000 PLN/)
  const editedClarification = 'Could you confirm the advertised salary range and the contract terms?'
  await draft.fill(editedClarification)

  await reply.getByRole('radio', { name: 'Negotiate compensation' }).check()
  const target = reply.getByLabel('Target amount')
  await target.fill('0')
  await expect(generate).toBeDisabled()
  await target.fill('22500')
  await expect(generate).toBeDisabled()
  await expect(reply.getByRole('combobox', { name: 'Currency', exact: true })).toHaveValue('')

  await confirmationTrigger.click()
  await confirmation.getByRole('button', { name: '20,000', exact: true }).click()
  await confirmation.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('PLN')
  await confirmation.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('month')
  await confirmation.getByRole('combobox', { name: 'Contract', exact: true }).selectOption('UoP')
  await confirmation.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('gross')

  await confirmation.getByRole('button', { name: 'Use in reply' }).click()
  await expect(reply.getByRole('combobox', { name: 'Currency', exact: true })).toHaveValue('PLN')
  await expect(reply.getByRole('combobox', { name: 'Salary period', exact: true })).toHaveValue('month')
  await expect(reply.getByRole('combobox', { name: 'Amount type', exact: true })).toHaveValue('gross')
  await generate.click()
  await expect(draft).toHaveValue(/20,000 PLN per month \(gross\) on UoP.*22,500 PLN per month \(gross\)/s)
  await expect(page).toHaveURL(/\/job-xray$/)

  await confirmationTrigger.click()
  await confirmation.getByLabel('Amount', { exact: true }).fill('18500')
  await page.keyboard.press('Escape')
  await expect(draft).toHaveCount(0)
  await expect(generate).toBeDisabled()
  await reply.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('EUR')
  await reply.getByRole('combobox', { name: 'Salary period', exact: true }).selectOption('day')
  await reply.getByRole('combobox', { name: 'Amount type', exact: true }).selectOption('invoice')
  await target.fill('650')
  await generate.click()
  await expect(draft).toHaveValue('Hi, thanks for sharing the role.\n\nWould you be open to 650 EUR per day (invoiced before tax, excluding VAT)?')

  await reply.getByRole('radio', { name: 'Clarify compensation' }).check()
  await expect(draft).toHaveValue(editedClarification)
  await reply.getByRole('radio', { name: 'Negotiate compensation' }).check()
  await expect(draft).toHaveValue(/650 EUR per day/)
})

for (const { lang, analyze, open, generate, message, expected } of [
  { lang: 'pl', analyze: 'Analizuj ofertę', open: 'Przygotuj odpowiedź', generate: 'Utwórz szkic', message: 'Wiadomość do rekrutera', expected: 'Czy mogę prosić o potwierdzenie widełek z ogłoszenia' },
  { lang: 'ua', analyze: 'Аналізувати пропозицію', open: 'Підготувати відповідь', generate: 'Створити чернетку', message: 'Повідомлення рекрутеру', expected: 'Чи можете підтвердити вказаний в оголошенні діапазон' },
]) {
  test(`generates a localized reply in ${lang}`, async ({ page, jobXRayPage }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await page.addInitScript((locale) => localStorage.setItem('approxmate.language', locale), lang)
    await page.route('**/api/job-analysis', (route) => route.fulfill({ json: { analysis: fullOffer } }))
    await jobXRayPage.goto()
    await page.getByRole('textbox').fill(richJobFixture.vacancy)
    await page.getByRole('button', { name: analyze }).click()
    await page.getByText(open, { exact: true }).click()
    await page.getByRole('button', { name: generate }).click()
    await expect(page.getByRole('textbox', { name: message })).toHaveValue(new RegExp(expected))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}
