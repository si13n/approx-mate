import { readCompareSnapshot, type CompareDrafts } from "./compareDrafts"
import { isRecord } from "./jobAnalysis"

const prefix = "approxmate.savedComparison."
export const maxComparisonNameLength = 80

export interface SavedComparison {
  id: string
  name: string
  savedAt: number
  offers: CompareDrafts
}

function readSavedComparison(id: string, raw: string): SavedComparison | undefined {
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) return
    const { name, savedAt } = value
    const offers = readCompareSnapshot(value.offers)
    if (offers && typeof name === "string" && name.trim() && name.length <= maxComparisonNameLength
      && typeof savedAt === "number" && Number.isFinite(new Date(savedAt).getTime())) {
      return { id, name, savedAt, offers }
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

export function saveComparison(name: string, offers: CompareDrafts): boolean {
  try {
    // Separate keys let tabs add or delete entries independently.
    localStorage.setItem(prefix + crypto.randomUUID(), JSON.stringify({ name, offers, savedAt: Date.now() }))
    return true
  } catch {
    return false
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
