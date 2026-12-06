import {
  isJobLink,
  isRecord,
  hasJobEvidence,
  MAX_JOB_TEXT_LENGTH,
  normalizeJobText,
  type JobAnalysisError,
  type JobAnalysisResponse,
} from "../src/lib/jobAnalysis"
import { publicJobUrl, readPublicVacancy, vacancyTextFromHtml } from "./jobSource"
import { extractJobAnalysis } from "./openaiJobXray"

export interface JobAnalysisEnv {
  OPENAI_API_KEY?: string
  OPENAI_JOB_XRAY_MODEL?: string
  JOB_ANALYSIS_RATE_LIMIT?: Pick<RateLimit, "limit">
}

const maxRequestBytes = 80_000

const errorStatus: Record<JobAnalysisError, number> = {
  METHOD_NOT_ALLOWED: 405,
  JOB_INPUT_INVALID: 400,
  JOB_INPUT_TOO_LONG: 413,
  JOB_INPUT_UNSUPPORTED: 400,
  JOB_SOURCE_UNREADABLE: 422,
  JOB_SOURCE_RESTRICTED: 422,
  JOB_SOURCE_MISSING: 422,
  JOB_SOURCE_TEMPORARY: 422,
  AI_UNAVAILABLE: 503,
  AI_TIMEOUT: 504,
  AI_RATE_LIMITED: 429,
  AI_INVALID_OUTPUT: 502,
}

function json(payload: JobAnalysisResponse): Response {
  const headers = new Headers({ "Cache-Control": "no-store" })
  if ("error" in payload && payload.error === "METHOD_NOT_ALLOWED") headers.set("Allow", "POST")
  return Response.json(payload, { headers, status: "error" in payload ? errorStatus[payload.error] : 200 })
}

type JobInput = { text: string } | { url: URL } | { error: JobAnalysisError }

async function readJobInput(request: Request): Promise<JobInput> {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if (type !== "application/json" || !request.body) return { error: "JOB_INPUT_INVALID" }
  if (Number(request.headers.get("Content-Length")) > maxRequestBytes) {
    return { error: "JOB_INPUT_TOO_LONG" }
  }

  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let raw = ""
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxRequestBytes) {
        await reader.cancel()
        return { error: "JOB_INPUT_TOO_LONG" }
      }
      raw += decoder.decode(value, { stream: true })
    }
    const data: unknown = JSON.parse(raw + decoder.decode())
    if (!isRecord(data) || !isRecord(data.input)) return { error: "JOB_INPUT_INVALID" }
    if (typeof data.input.value !== "string") return { error: "JOB_INPUT_INVALID" }
    if (data.input.kind === "url") {
      const url = publicJobUrl(data.input.value.trim())
      return url ? { url } : { error: "JOB_INPUT_UNSUPPORTED" }
    }
    if (data.input.kind !== "text") {
      return { error: "JOB_INPUT_INVALID" }
    }

    if (data.input.value.length > MAX_JOB_TEXT_LENGTH) return { error: "JOB_INPUT_TOO_LONG" }
    const text = normalizeJobText(data.input.value)
    if (text.length > MAX_JOB_TEXT_LENGTH) return { error: "JOB_INPUT_TOO_LONG" }
    if (!text) return { error: "JOB_INPUT_INVALID" }
    if (isJobLink(text)) return { error: "JOB_INPUT_UNSUPPORTED" }
    return { text }
  } catch {
    return { error: "JOB_INPUT_INVALID" }
  } finally {
    reader.releaseLock()
  }
}

export async function getJobAnalysisResponse(
  request: Request,
  env: JobAnalysisEnv,
  fetcher: typeof fetch = fetch,
  extractText = vacancyTextFromHtml,
): Promise<Response> {
  if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" })
  const origin = request.headers.get("Origin")
  if (origin && origin !== new URL(request.url).origin) return json({ error: "JOB_INPUT_INVALID" })

  const input = await readJobInput(request)
  if ("error" in input) return json(input)
  if (!env.OPENAI_API_KEY || !env.JOB_ANALYSIS_RATE_LIMIT) return json({ error: "AI_UNAVAILABLE" })

  try {
    const key = request.headers.get("CF-Connecting-IP") || "local"
    const { success } = await env.JOB_ANALYSIS_RATE_LIMIT.limit({ key })
    if (!success) return json({ error: "AI_RATE_LIMITED" })
  } catch {
    return json({ error: "AI_UNAVAILABLE" })
  }

  const sourceUrl = "url" in input ? input.url.href : undefined
  const source = "url" in input ? await readPublicVacancy(input.url, fetcher, extractText) : input
  if ("error" in source) return json({ error: source.error, sourceUrl })

  const model = env.OPENAI_JOB_XRAY_MODEL?.trim() || undefined
  const result = await extractJobAnalysis(source.text, env.OPENAI_API_KEY, model, fetcher)
  if ("analysis" in result && sourceUrl) {
    const { analysis } = result
    if (!hasJobEvidence(analysis)) {
      return json({ error: "JOB_SOURCE_UNREADABLE", sourceUrl })
    }
    return json({ analysis, sourceUrl })
  }
  return json(result)
}
