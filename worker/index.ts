import { googleDeleteStartPath } from "./accountDeleteVerification"
import { accountDeletePath, getAccountDeleteResponse, type AccountDeleteEnv } from "./accountDelete"
import { getAccountComparisonDelete, isAccountComparisonDeleteRequest, type AccountComparisonDeleteEnv } from "./accountComparisonDelete"
import { getAccountComparisonReads, isAccountComparisonReadPath } from "./accountComparisonReads"
import { getAccountSessionResponse } from "./accountSessions"
import { getGoogleSignInResponse, googleCallbackPath, googleStartPath, type GoogleAccountEnv } from "./googleSignIn"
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

    if (url.pathname === googleStartPath || url.pathname === googleDeleteStartPath || url.pathname === googleCallbackPath) {
      return getGoogleSignInResponse(request, env)
    }

    if (url.pathname === "/api/account/session" || url.pathname === "/api/account/logout") {
      return getAccountSessionResponse(request, env.ACCOUNT_DB)
    }

    if (url.pathname === accountDeletePath) {
      return getAccountDeleteResponse(request, env)
    }

    if (isAccountComparisonDeleteRequest(request)) {
      return getAccountComparisonDelete(request, env)
    }

    if (isAccountComparisonReadPath(url.pathname)) {
      return getAccountComparisonReads(request, env)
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
} satisfies ExportedHandler<Env & JobAnalysisEnv & GoogleAccountEnv & AccountComparisonDeleteEnv & AccountDeleteEnv>
