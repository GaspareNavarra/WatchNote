<script setup lang="ts">
// Preferenze: lingua, notifiche, barra in basso e conferme. Tutto si applica subito.
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import { useNotificationsStore } from '../../stores/notifications'
import { useNavPreferencesStore } from '../../stores/navPreferences'
import { useWatchPreferencesStore } from '../../stores/watchPreferences'
import { useChatPreferencesStore } from '../../stores/chatPreferences'
import { useLocaleStore } from '../../stores/locale'
import type { AppLocale } from '../../i18n'

const { t } = useI18n({ useScope: 'global' })
const toast = useToast()
const notifications = useNotificationsStore()
const nav = useNavPreferencesStore()
const watchPrefs = useWatchPreferencesStore()
const chatPrefs = useChatPreferencesStore()
const locale = useLocaleStore()

const LANGS: { value: AppLocale; label: string }[] = [
  { value: 'it', label: 'Italiano' },
  { value: 'en', label: 'English' },
]

onMounted(() => {
  if (!notifications.ready) notifications.init()
})

const checked = (e: Event) => (e.target as HTMLInputElement).checked

async function onNotif(e: Event) {
  const box = e.target as HTMLInputElement
  try {
    await notifications.setEnabled(box.checked)
  } catch {
    toast.add({ severity: 'warn', summary: t('settings.notifications.title'), detail: t('settings.notifications.permissionDenied'), life: 4000 })
  }
  // se il permesso è stato negato l'interruttore torna com'era
  box.checked = notifications.enabled
}
</script>

<template>
  <div class="sys-grid">
    <div class="sys-card glass">
      <h3>{{ t('settings.language.title') }}</h3>
      <p>{{ t('settings.sys.langHint') }}</p>
      <div class="pf-seg" role="group" :aria-label="t('settings.language.title')">
        <button v-for="l in LANGS" :key="l.value" type="button" :aria-pressed="locale.locale === l.value" @click="locale.setLocale(l.value)">
          {{ l.label }}
        </button>
      </div>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.sys.notifTitle') }}</h3>
      <label class="c-switch">
        <span>{{ t('settings.sys.notifLabel') }}<small>{{ t('settings.notifications.subtitle') }}</small></span>
        <input type="checkbox" :checked="notifications.enabled" @change="onNotif" />
      </label>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.sys.navTitle') }}</h3>
      <label class="c-switch">
        <span>{{ t('settings.navBar.subtitle') }}<small>{{ t('settings.sys.navHint') }}</small></span>
        <input type="checkbox" :checked="nav.autoHide" @change="nav.setAutoHide(checked($event))" />
      </label>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.sys.confirmTitle') }}</h3>
      <p>{{ t('settings.sys.confirmHint') }}</p>
      <label class="c-switch">
        <span>{{ t('settings.watchConfirm.title') }}<small>{{ t('settings.watchConfirm.subtitle') }}</small></span>
        <input type="checkbox" :checked="watchPrefs.confirmMarkAllViews" @change="watchPrefs.setConfirmMarkAllViews(checked($event))" />
      </label>
      <label class="c-switch">
        <span>{{ t('settings.chatConfirm.title') }}<small>{{ t('settings.chatConfirm.subtitle') }}</small></span>
        <input type="checkbox" :checked="chatPrefs.confirmDeleteChat" @change="chatPrefs.setConfirmDeleteChat(checked($event))" />
      </label>
    </div>
  </div>
</template>
