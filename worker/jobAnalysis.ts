import {
  hasJobEvidence,
  isJobLink,
  isRecord,
  MAX_JOB_TEXT_LENGTH,
  normalizeJobText,
  type JobAnalysisError,
} from "../src/lib/jobAnalysis"
import { publicJobUrl, readPublicVacancy, vacancyTextFromHtml } from "./jobSource"
import { authorizeJobTools, jobToolsJson, jobToolsRequestError, readJobToolsJson, type JobAnalysisEnv } from "./jobToolsHttp"
import { extractJobAnalysis } from "./openaiJobXray"

export type { JobAnalysisEnv } from "./jobToolsHttp"

const maxRequestBytes = 80_000

type JobInput = { text: string } | { url: URL } | { error: JobAnalysisError }

async function readJobInput(request: Request): Promise<JobInput> {
  const input = await readJobToolsJson(request, maxRequestBytes)
  if ("error" in input) return input
  const { data } = input
  if (!isRecord(data) || !isRecord(data.input)) return { error: "JOB_INPUT_INVALID" }
  if (typeof data.input.value !== "string") return { error: "JOB_INPUT_INVALID" }
  if (data.input.kind === "url") {
    const url = publicJobUrl(data.input.value.trim())
    return url ? { url } : { error: "JOB_INPUT_UNSUPPORTED" }
  }
  if (data.input.kind !== "text") return { error: "JOB_INPUT_INVALID" }

  if (data.input.value.length > MAX_JOB_TEXT_LENGTH) return { error: "JOB_INPUT_TOO_LONG" }
  const text = normalizeJobText(data.input.value)
  if (text.length > MAX_JOB_TEXT_LENGTH) return { error: "JOB_INPUT_TOO_LONG" }
  if (!text) return { error: "JOB_INPUT_INVALID" }
  if (isJobLink(text)) return { error: "JOB_INPUT_UNSUPPORTED" }
  return { text }
}

export async function getJobAnalysisResponse(
  request: Request,
  env: JobAnalysisEnv,
  fetcher: typeof fetch = fetch,
  extractText = vacancyTextFromHtml,
): Promise<Response> {
  const requestError = jobToolsRequestError(request)
  if (requestError) return jobToolsJson({ error: requestError })

  const input = await readJobInput(request)
  if ("error" in input) return jobToolsJson(input)
  const access = await authorizeJobTools(request, env)
  if ("error" in access) return jobToolsJson({ error: access.error })

  const sourceUrl = "url" in input ? input.url.href : undefined
  const source = "url" in input ? await readPublicVacancy(input.url, fetcher, extractText) : input
  if ("error" in source) return jobToolsJson({ error: source.error, sourceUrl })

  const result = await extractJobAnalysis(source.text, access.apiKey, access.model, fetcher)
  if ("analysis" in result && sourceUrl) {
    const { analysis } = result
    if (!hasJobEvidence(analysis)) {
      return jobToolsJson({ error: "JOB_SOURCE_UNREADABLE", sourceUrl })
    }
    return jobToolsJson({ analysis, sourceUrl })
  }
  return jobToolsJson(result)
}
