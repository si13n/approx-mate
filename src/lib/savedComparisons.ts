import { readCompareSnapshot, type CompareDrafts } from "./compareDrafts"
import { isRecord } from "./jobAnalysis"

const prefix = "approxmate.savedComparison."

export interface SavedComparison {
  id: string
  name?: string
  savedAt: number
  offers: CompareDrafts
}

function readSavedComparison(id: string, raw: string): SavedComparison | undefined {
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) return
    const { name, savedAt } = value
    const offers = readCompareSnapshot(value.offers)
    if (offers && typeof savedAt === "number" && Number.isFinite(new Date(savedAt).getTime())) {
      return { id, name: typeof name === "string" && name.trim() && name.length <= 80 ? name : undefined, savedAt, offers }
    }
  } catch {
    // Skip an unreadable entry without losing the other comparisons.
  }
}

export function loadSavedComparisons(): SavedComparison[] | null {
  try {
    const entries: SavedComparison[] = []
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue
      const raw = localStorage.getItem(key)
      const entry = raw && readSavedComparison(key.slice(prefix.length), raw)
      if (entry) entries.push(entry)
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
  const file = new Blob([JSON.stringify({ version: 1, comparisons }, null, 2)], { type: "application/json" })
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
