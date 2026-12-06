import { isRecord, MAX_JOB_TEXT_LENGTH, type JobSourceError } from "../src/lib/jobAnalysis"

const maxUrlLength = 2_048
const maxDocumentBytes = 1_500_000
const maxRedirects = 2
const redirects = new Set([301, 302, 303, 307, 308])

// Restrict reads to vacancy routes on known public boards. Apply the same rules to redirects.
const vacancyRoutes = new Map<string, RegExp>([
  ["www.pracuj.pl", /^\/praca\/[^/]+,oferta,\d+\/?$/],
  ["justjoin.it", /^\/job-offer\/[^/]+\/?$/],
  ["nofluffjobs.com", /^\/(?:[a-z]{2}\/)?job\/[^/]+\/?$/],
  ["jobs.lever.co", /^\/[^/]+\/[a-f0-9-]{36}\/?$/i],
  ["boards.greenhouse.io", /^\/[^/]+\/jobs\/\d+\/?$/],
  ["job-boards.greenhouse.io", /^\/[^/]+\/jobs\/\d+\/?$/],
])

export function publicJobUrl(value: string, base?: URL): URL | null {
  if (!value || value.length > maxUrlLength || /[\s\\]/.test(value)) return null
  try {
    const input = /^(?:[a-z\d-]+\.)+[a-z]{2,}\//i.test(value) && !base ? `https://${value}` : value
    const url = new URL(input, base)
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null
    if (url.hostname === "pracuj.pl") url.hostname = "www.pracuj.pl"
    if (url.hostname === "www.pracuj.pl") url.pathname = url.pathname.replace(/%2c/gi, ",")
    if (/%(?:2f|5c|25)/i.test(url.pathname) || !vacancyRoutes.get(url.hostname)?.test(url.pathname)) return null
    url.hash = ""
    url.search = ""
    return url.href.length <= maxUrlLength ? url : null
  } catch {
    return null
  }
}

async function readHtml(response: Response): Promise<string> {
  const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()
  if ((type !== "text/html" && type !== "application/xhtml+xml")
    || Number(response.headers.get("Content-Length")) > maxDocumentBytes || !response.body) {
    await response.body?.cancel()
    return ""
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let html = ""
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return html + decoder.decode()
      size += value.byteLength
      if (size > maxDocumentBytes) {
        await reader.cancel()
        return ""
      }
      html += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

function jobPosting(value: unknown, depth = 0): Record<string, unknown> | undefined {
  if (depth > 4) return
  if (Array.isArray(value)) {
    for (const item of value) {
      const job = jobPosting(item, depth + 1)
      if (job) return job
    }
  }
  if (isRecord(value)) {
    const type = value["@type"]
    if (type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"))) return value
    return jobPosting(value["@graph"], depth + 1)
  }
}

const htmlEntities: Record<string, string> = {
  amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: " ", thinsp: " ",
  ndash: "–", mdash: "—", euro: "€", dollar: "$", plusmn: "±",
  ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", bull: "•", middot: "·",
  oacute: "ó", Oacute: "Ó",
}

function decodeHtmlText(text: string): string {
  return text.replace(/&(#(?:x[\da-f]+|\d+)|[a-z]+);/gi, (entity, name: string) => {
    if (!name.startsWith("#")) return htmlEntities[name] ?? entity
    const digits = name.slice(1).toLowerCase()
    const code = digits.startsWith("x") ? Number.parseInt(digits.slice(1), 16) : Number(digits)
    if (code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return entity
    return String.fromCodePoint(code)
  })
}

function cleanText(value: string) {
  return value.normalize("NFC").split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n")
}

async function htmlText(html: string, fragment = false) {
  const structured: string[] = []
  const filter = new HTMLRewriter()
    .on('script[type="application/ld+json"]', {
      element() { structured.push("") },
      text(chunk) { structured[structured.length - 1] += chunk.text },
    })
    .on("script, style, noscript, template, svg, nav, footer, aside, [hidden], [aria-hidden=true]", {
      element(element) { element.remove() },
    })
  // The callbacks see original descendants, so read the visible text from the filtered stream.
  const filtered = filter.transform(new Response(fragment ? `<body>${html}</body>` : html))
  let body = ""
  let documentTitle = ""
  let heading = ""
  let metaDescription = ""
  const read = new HTMLRewriter()
    .on("title", { text(chunk) { documentTitle += chunk.text } })
    .on("h1", { text(chunk) { heading += chunk.text + (chunk.lastInTextNode ? " " : "") } })
    .on('meta[property="og:description"], meta[name="description"]', {
      element(element) { metaDescription ||= element.getAttribute("content") ?? "" },
    })
    .on("body h1, body h2, body h3, body h4, body p, body li, body section, body article, body div, body tr, body br", {
      element() { body += "\n" },
    })
    .on("body", { text(chunk) { body += chunk.text } })
  await read.transform(filtered).text()
  return {
    body: cleanText(decodeHtmlText(body)),
    title: cleanText(decodeHtmlText(documentTitle)),
    heading: cleanText(decodeHtmlText(heading)),
    metaDescription: decodeHtmlText(metaDescription),
    structured,
  }
}

function scalar(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim().slice(0, 300)
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return ""
}

function structuredTerms(job: Record<string, unknown>) {
  const company = isRecord(job.hiringOrganization) ? scalar(job.hiringOrganization.name) : ""
  const locations = Array.isArray(job.jobLocation) ? job.jobLocation : [job.jobLocation]
  const location = locations.slice(0, 5).flatMap((place) => {
    if (!isRecord(place) || !isRecord(place.address)) return []
    return [scalar(place.address.addressLocality), scalar(place.address.addressCountry)].filter(Boolean).join(", ")
  }).filter(Boolean).join("; ")
  const salary = isRecord(job.baseSalary) ? job.baseSalary : {}
  const range = isRecord(salary.value) ? salary.value : {}
  const amounts = [scalar(range.minValue), scalar(range.maxValue)].filter(Boolean)
  const pay = [amounts.length ? amounts.join("–") : scalar(range.value ?? salary.value),
    scalar(salary.currency ?? job.salaryCurrency), scalar(range.unitText)].filter(Boolean).join(" ")
  const contract = Array.isArray(job.employmentType) ? job.employmentType.map(scalar).filter(Boolean).join(", ") : scalar(job.employmentType)
  return [
    ["Role", scalar(job.title)], ["Company", company], ["Location", location],
    ["Employment", contract], ["Work mode", scalar(job.jobLocationType)], ["Base salary", pay],
  ].flatMap(([label, value]) => value ? [`${label}: ${value}`] : [])
}

export async function vacancyTextFromHtml(html: string): Promise<string> {
  const page = await htmlText(html)
  if (/just a moment|access denied|verify (?:you are|that you are) human|attention required/i.test(page.title)) return ""
  let posting: Record<string, unknown> | undefined
  for (const script of page.structured) {
    try {
      posting = jobPosting(JSON.parse(script))
      if (posting) break
    } catch {
      // A page may have other, malformed JSON-LD blocks.
    }
  }

  const description = typeof posting?.description === "string"
    ? (await htmlText(posting.description, true)).body
    : ""
  if (description.length < 80 && (!page.heading || page.body.length < 160)) return ""

  const sections = [...(posting ? structuredTerms(posting) : []), page.heading || page.title, page.metaDescription, description, page.body]
  return [...new Set(sections.flatMap((section) => cleanText(section).split("\n")).filter(Boolean))]
    .join("\n").slice(0, MAX_JOB_TEXT_LENGTH)
}

type VacancySource = { text: string } | { error: JobSourceError }

function sourceFailure(status: number): JobSourceError {
  if (status === 401 || status === 403) return "JOB_SOURCE_RESTRICTED"
  if (status === 404 || status === 410) return "JOB_SOURCE_MISSING"
  if (status === 408 || status === 429 || status >= 500) return "JOB_SOURCE_TEMPORARY"
  return "JOB_SOURCE_UNREADABLE"
}

export async function readPublicVacancy(
  initialUrl: URL,
  fetcher: typeof fetch,
  extractText = vacancyTextFromHtml,
): Promise<VacancySource> {
  const signal = AbortSignal.timeout(8_000)
  let url = initialUrl
  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const response = await fetcher(url, {
        redirect: "manual",
        signal,
        headers: { Accept: "text/html,application/xhtml+xml;q=0.9" },
      })
      if (redirects.has(response.status)) {
        const next = publicJobUrl(response.headers.get("Location") ?? "", url)
        await response.body?.cancel()
        if (!next || hop === maxRedirects) return { error: "JOB_SOURCE_UNREADABLE" }
        url = next
        continue
      }
      if (!response.ok) {
        await response.body?.cancel()
        return { error: sourceFailure(response.status) }
      }
      const html = await readHtml(response)
      if (!html) return { error: "JOB_SOURCE_UNREADABLE" }
      const text = await extractText(html).catch(() => "")
      return text ? { text } : { error: "JOB_SOURCE_UNREADABLE" }
    }
  } catch {
    return { error: "JOB_SOURCE_TEMPORARY" }
  }
  return { error: "JOB_SOURCE_UNREADABLE" }
}
