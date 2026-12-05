import { getJobAnalysisResponse, type JobAnalysisEnv } from "./jobAnalysis"
import { getExchangeRatesResponse } from "./exchangeRates"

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

    if (url.pathname === "/api/exchange-rates") {
      return getExchangeRatesResponse(
        request,
        (caches as WorkerCacheStorage).default,
      )
    }

    if (url.pathname === "/api/job-analysis") {
      return getJobAnalysisResponse(request, env)
    }

    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env & JobAnalysisEnv>
