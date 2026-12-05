import { useState } from "react"
import { type TaxProfile, DEFAULT_TAX_PROFILE } from "../config/tax"

const STORAGE_KEY = "approxmate.taxProfile"

export function useTaxProfile() {
  const [profile, setProfile] = useState<TaxProfile>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<TaxProfile> | null
        return {
          b2b: { ...DEFAULT_TAX_PROFILE.b2b, ...parsed?.b2b },
          uop: { ...DEFAULT_TAX_PROFILE.uop, ...parsed?.uop },
        }
      }
    } catch {
      // Use the defaults when storage is unavailable or unreadable.
    }
    return DEFAULT_TAX_PROFILE
  })

  // Persist to localStorage whenever profile changes
  const updateProfile = (newProfile: TaxProfile) => {
    setProfile(newProfile)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile))
    } catch (e) {
      console.warn("[TaxProfile] Failed to save to localStorage", e)
    }
  }

  const resetToDefaults = () => {
    updateProfile(DEFAULT_TAX_PROFILE)
  }

  return {
    profile,
    updateProfile,
    resetToDefaults,
  }
}
