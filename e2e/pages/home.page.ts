import type { Locator, Page } from '@playwright/test'
import { BasePage } from './base.page'

/** Page object for the landing page and its lightweight salary preview. */
export class HomePage extends BasePage {
  readonly heading: Locator
  readonly salarySlider: Locator
  readonly grossAmount: Locator
  readonly takeHomeAmount: Locator
  readonly detailedCalculatorButton: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole('heading', { level: 1 })
    this.salarySlider = page.getByRole('slider', {
      name: 'Monthly gross salary in PLN',
    })
    this.grossAmount = page.getByRole('textbox', { name: 'Monthly gross amount in PLN' })
    this.takeHomeAmount = page.locator('.home-result__value')
    this.detailedCalculatorButton = page.getByRole('button', {
      name: 'Calculate in detail',
    })
  }

  /** Open the landing page through Playwright's configured base URL. */
  async goto() {
    await this.open('/')
  }

  /** Continue from the landing-page preview to the full calculator. */
  async openDetailedCalculator() {
    await this.detailedCalculatorButton.click()
  }
}
