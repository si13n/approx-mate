import type { CvMatchResult } from "../src/lib/cvMatch"
import type { JobAnalysisError, JobAnalysisResponse } from "../src/lib/jobAnalysis"

export interface JobAnalysisEnv {
  OPENAI_API_KEY?: string
  OPENAI_JOB_XRAY_MODEL?: string
  JOB_ANALYSIS_RATE_LIMIT?: Pick<RateLimit, "limit">
}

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

export function jobToolsJson(payload: JobAnalysisResponse | CvMatchResult): Response {
  const headers = new Headers({ "Cache-Control": "no-store" })
  const error = "error" in payload ? payload.error : undefined
  if (error === "METHOD_NOT_ALLOWED") headers.set("Allow", "POST")
  return Response.json(payload, { headers, status: error ? errorStatus[error] : 200 })
}

export function jobToolsRequestError(request: Request): JobAnalysisError | undefined {
  if (request.method !== "POST") return "METHOD_NOT_ALLOWED"
  const origin = request.headers.get("Origin")
  if (origin && origin !== new URL(request.url).origin) return "JOB_INPUT_INVALID"
}

type JsonInput = { data: unknown } | { error: "JOB_INPUT_INVALID" | "JOB_INPUT_TOO_LONG" }

export async function readJobToolsJson(request: Request, maxRequestBytes: number): Promise<JsonInput> {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if (type !== "application/json" || !request.body) return { error: "JOB_INPUT_INVALID" }
  if (Number(request.headers.get("Content-Length")) > maxRequestBytes) return { error: "JOB_INPUT_TOO_LONG" }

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
    return { data }
  } catch {
    return { error: "JOB_INPUT_INVALID" }
  } finally {
    reader.releaseLock()
  }
}

export async function authorizeJobTools(
  request: Request,
  env: JobAnalysisEnv,
): Promise<{ apiKey: string; model?: string } | { error: "AI_UNAVAILABLE" | "AI_RATE_LIMITED" }> {
  if (!env.OPENAI_API_KEY || !env.JOB_ANALYSIS_RATE_LIMIT) return { error: "AI_UNAVAILABLE" }
  try {
    const key = request.headers.get("CF-Connecting-IP") || "local"
    const { success } = await env.JOB_ANALYSIS_RATE_LIMIT.limit({ key })
    if (!success) return { error: "AI_RATE_LIMITED" }
    return { apiKey: env.OPENAI_API_KEY, model: env.OPENAI_JOB_XRAY_MODEL?.trim() || undefined }
  } catch {
    return { error: "AI_UNAVAILABLE" }
  }
}
