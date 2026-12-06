const amount = String.raw`(?:\d{1,3}(?:[., \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{1,2})?(?:[ \u00a0\u202f]*k\b)?`
const currency = String.raw`(?:(?<!\p{L})(?:PLN|EUR|USD|zł)(?!\p{L})|[€$])`
const range = `(${amount})\\s*(?:[–—-]|\\bto\\b|\\bdo\\b)\\s*(${amount})`
const prefixedRange = new RegExp(`${currency}\\s*${range}(?![\\d.,])`, "giu")
const suffixedRange = new RegExp(`(?<![\\w.,])${range}\\s*${currency}`, "giu")
const prefixedAmount = new RegExp(`${currency}\\s*(${amount})(?![\\d.,])`, "giu")
const suffixedAmount = new RegExp(`(?<![\\w.,])(${amount})\\s*${currency}`, "giu")

function salaryRanges(quote: string) {
  return [...quote.matchAll(prefixedRange), ...quote.matchAll(suffixedRange)]
}

export function quotedSalaryRange(evidence: string[]): string | undefined {
  if (evidence.length !== 1) return
  const [range, alternative] = salaryRanges(evidence[0])
  if (range && !alternative) return range[0].replace(/\s+/g, " ")
}

function parseAmount(raw: string, inheritThousands = false): number {
  const thousands = inheritThousands || /k$/i.test(raw)
  const compact = raw.replace(/\s/g, "").replace(/k$/i, "")
  const decimal = compact.match(/[.,](\d{1,2})$/)
  const integer = decimal ? compact.slice(0, decimal.index) : compact
  return Number(`${integer.replace(/[.,]/g, "")}${decimal ? `.${decimal[1]}` : ""}`) * (thousands ? 1000 : 1)
}

export function quotedSalaryAmounts(evidence: string[]): number[] {
  const options = new Set<number>()
  for (const quote of evidence) {
    const ranges = salaryRanges(quote)
    if (ranges.length > 0) {
      for (const [, lower, upper] of ranges) {
        const shortLower = /^\d{1,2}(?:[.,]\d{1,2})?$/.test(lower)
        options.add(parseAmount(lower, shortLower && /k$/i.test(upper)))
        options.add(parseAmount(upper))
      }
    } else {
      for (const [, raw] of [...quote.matchAll(prefixedAmount), ...quote.matchAll(suffixedAmount)]) {
        options.add(parseAmount(raw))
      }
    }
  }
  return [...options].filter((value) => Number.isFinite(value) && value > 0)
}
