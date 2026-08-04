import { defineStore } from 'pinia'

const STORAGE_KEY = 'watchnote-confirm-mark-all-views'

function loadInitial(): { confirmMarkAllViews: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw !== null) {
      return { confirmMarkAllViews: raw === 'true' }
    }
  } catch {
    // ignore unavailable storage
  }
  return { confirmMarkAllViews: true }
}

export const useWatchPreferencesStore = defineStore('watchPreferences', {
  state: () => loadInitial(),
  actions: {
    setConfirmMarkAllViews(value: boolean) {
      this.confirmMarkAllViews = value
      try {
        localStorage.setItem(STORAGE_KEY, String(value))
      } catch {
        // ignore unavailable storage
      }
    },
  },
})
