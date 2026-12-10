import { getAccountSessionResponse } from "./accountSessions"
import { getCvMatchResponse } from "./cvMatch"
import { getJobAnalysisResponse } from "./jobAnalysis"
import { getExchangeRatesResponse } from "./exchangeRates"
import type { JobAnalysisEnv } from "./jobToolsHttp"

type WorkerCacheStorage = CacheStorage & { readonly default: Cache }

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.hostname === "www.approxmate.me") {
      return Response.redirect(
        `https://approxmate.me${url.pathname}${url.search}`,
        301,
      )
    }

    if (url.pathname === "/api/account/session" || url.pathname === "/api/account/logout") {
      return getAccountSessionResponse(request, env.ACCOUNT_DB)
    }

    if (url.pathname === "/api/exchange-rates") {
      return getExchangeRatesResponse(
        request,
        (caches as WorkerCacheStorage).default,
      )
    }

    if (url.pathname === "/api/job-analysis") {
      return getJobAnalysisResponse(request, env)
    }

    if (url.pathname === "/api/cv-match") {
      return getCvMatchResponse(request, env)
    }

    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env & JobAnalysisEnv & { ACCOUNT_DB?: D1Database }>
