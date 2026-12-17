function gtag(...args: unknown[]): void {
  if (typeof window.gtag === "function") {
    window.gtag(...args)
  }
}

export function trackPageView(): void {
  gtag("event", "page_view")
}

export function trackCalculatorUsed(): void {
  gtag("event", "calculator_used")
}

export function trackModeChanged(mode: "net" | "gross"): void {
  gtag("event", "mode_changed", { mode })
}

export function trackCurrencyChanged(currency: "USD" | "EUR" | "PLN"): void {
  gtag("event", "currency_changed", { currency })
}

export function trackLanguageChanged(language: "en" | "pl" | "ua"): void {
  const langMap = { en: "EN", pl: "PL", ua: "UA" }
  gtag("event", "language_changed", { language: langMap[language] })
}

export function trackRecruiterMessageCopy(): void {
  gtag("event", "recruiter_message_copy")
}

export function trackJobXRayEvent(event:
  "job_xray_analysis_completed" | "job_xray_card_preview_opened" | "job_xray_card_download_requested",
): void {
  gtag("event", event)
}

export function trackComparisonEvent(event: "comparison_completed" | "comparison_saved"): void {
  try {
    gtag("event", event)
  } catch {
    // Analytics must not interrupt comparison or local saving.
  }
}

export function trackQuickScenarioClick(scenario: string): void {
  gtag("event", "quick_scenario_click", { scenario })
}

export function trackFeedbackClick(): void {
  gtag("event", "feedback_click")
}

export function trackTaxProfileOpen(): void {
  gtag("event", "tax_profile_open")
}

export function trackB2BRateChanged(rate: number): void {
  gtag("event", "b2b_rate_changed", { rate: Math.round(rate * 100) })
}

export function trackB2BZUSChanged(zus: string): void {
  gtag("event", "b2b_zus_changed", { zus })
}

export function trackUoPKUPChanged(kupType: string): void {
  gtag("event", "uop_kup_changed", { kup_type: kupType })
}

export function trackUoPPPKChanged(enabled: boolean): void {
  gtag("event", "uop_ppk_changed", { enabled })
}

export function trackTaxProfileReset(): void {
  gtag("event", "tax_profile_reset")
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    dataLayer?: unknown[]
  }
}
