import type { CompareDrafts } from "./compareDrafts"
import { createSavedComparisonExport, readSavedComparison, readSavedComparisonImportEntry, type SavedComparison } from "./savedComparisonSnapshot"
import { toMonthlyAmount } from "./salaryPeriod"
import { isRecord } from "./jobAnalysis"

const prefix = "approxmate.savedComparison."

export type { SavedComparison } from "./savedComparisonSnapshot"

export function loadSavedComparisons(): SavedComparison[] | null {
  try {
    const entries: SavedComparison[] = []
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      const raw = localStorage.getItem(key)
      try {
        const entry = raw && readSavedComparison(key.slice(prefix.length), JSON.parse(raw))
        if (entry) entries.push(entry)
      } catch {
        // Skip an unreadable entry without losing the other comparisons.
      }
    }
    return entries.sort((a, b) => b.savedAt - a.savedAt || a.id.localeCompare(b.id))
  } catch {
    return null
  }
}

export function saveComparison(offers: CompareDrafts): boolean {
  try {
    // Separate keys let tabs add or delete entries independently.
    localStorage.setItem(prefix + crypto.randomUUID(), JSON.stringify({ offers, savedAt: Date.now() }))
    return true
  } catch {
    return false
  }
}

export function downloadSavedComparisons(comparisons: readonly SavedComparison[]) {
  const file = new Blob([JSON.stringify(createSavedComparisonExport(comparisons), null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = "approxmate-comparisons.json"
  link.hidden = true
  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    // Let the browser consume the object URL before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
}

const maxImportBytes = 10 * 1024 * 1024

export type ComparisonImportError = "invalidFile" | "unsupportedVersion" | "fileTooLarge" | "readFailed"
type ComparisonImport = { entries: SavedComparison[] } | { error: ComparisonImportError }

export async function readComparisonImport(file: File): Promise<ComparisonImport> {
  if (file.size > maxImportBytes) return { error: "fileTooLarge" }
  let content: string
  try {
    content = await file.text()
  } catch {
    return { error: "readFailed" }
  }

  try {
    const value: unknown = JSON.parse(content)
    if (!isRecord(value) || typeof value.version !== "number") return { error: "invalidFile" }
    if (value.version !== 1) return { error: "unsupportedVersion" }
    if (!Array.isArray(value.comparisons)) return { error: "invalidFile" }

    const entries: SavedComparison[] = []
    for (const item of value.comparisons) {
      const entry = readSavedComparisonImportEntry(item)
      if (!entry) return { error: "invalidFile" }
      entries.push(entry)
    }
    return { entries }
  } catch {
    return { error: "invalidFile" }
  }
}

export async function importSavedComparisons(entries: readonly SavedComparison[]): Promise<{ added: number; failed: boolean }> {
  let added = 0
  function writeNewEntries() {
    for (const entry of entries) {
      const key = prefix + entry.id
      if (localStorage.getItem(key) !== null) continue
      const { name, offers, savedAt } = entry
      localStorage.setItem(key, JSON.stringify({ name, offers, savedAt }))
      added += 1
    }
  }

  try {
    if (navigator.locks) await navigator.locks.request(prefix, writeNewEntries)
    else writeNewEntries()
    return { added, failed: false }
  } catch {
    return { added, failed: true }
  }
}

export function deleteComparison(id: string): boolean {
  try {
    localStorage.removeItem(prefix + id)
    return true
  } catch {
    return false
  }
}

export function isComparisonStorageEvent(event: StorageEvent): boolean {
  return event.key === null || event.key.startsWith(prefix)
}
