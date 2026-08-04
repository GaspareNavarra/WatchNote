import { defineStore } from 'pinia'

const STORAGE_KEY = 'watchnote-confirm-delete-chat'

function loadInitial(): { confirmDeleteChat: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw !== null) {
      return { confirmDeleteChat: raw === 'true' }
    }
  } catch {
    // ignore unavailable storage
  }
  return { confirmDeleteChat: true }
}

export const useChatPreferencesStore = defineStore('chatPreferences', {
  state: () => loadInitial(),
  actions: {
    setConfirmDeleteChat(value: boolean) {
      this.confirmDeleteChat = value
      try {
        localStorage.setItem(STORAGE_KEY, String(value))
      } catch {
        // ignore unavailable storage
      }
    },
  },
})
