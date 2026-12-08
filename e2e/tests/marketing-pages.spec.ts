import { expect, test } from '../fixtures/app.fixture'
import { CURRENT_TAX_YEAR } from "../../src/config/tax"

test('explains calculations and links to the open-source project', async ({
  aboutPage,
  howItWorksPage,
  page,
}) => {
  await test.step('Verify the How it works page', async () => {
    await howItWorksPage.goto()
    await expect(howItWorksPage.heading).toBeVisible()
    await expect(howItWorksPage.activeNavigationLink).toHaveText('How it works')
    await expect(page.getByRole('link', { name: 'Open Job X-Ray' })).toHaveAttribute('href', '/job-xray')
    await expect(page.getByRole('heading', { name: 'Polish tax rules' })).toBeVisible()
    await expect(page.getByText(`Active ruleset: ${CURRENT_TAX_YEAR}`)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Read the calculation notes' })).toHaveAttribute('href', /TAX_RULES_POLAND.md$/)
  })

  await test.step('Verify the About page', async () => {
    await aboutPage.goto()
    await expect(aboutPage.heading).toBeVisible()
    await expect(aboutPage.activeNavigationLink).toHaveText('About')
    await expect(page.getByRole('heading', { name: 'Scheduled development' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Human direction and review' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'View the roadmap' })).toHaveAttribute('href', /\/issues\/15$/)
    await expect(page.getByRole('link', { name: 'MIT licence' })).toHaveAttribute('href', /\/LICENSE$/)
  })
})
