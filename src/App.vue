<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
import { useToast } from 'primevue/usetoast'
import { useAuthStore } from './stores/auth'
import { useProgressStore } from './stores/progress'
import { POINTS } from './lib/profile/achievements'
import AppNav from './components/AppNav.vue'
import AchvBadge from './components/profile/AchvBadge.vue'
import NsfwLayer from './components/nsfw/NsfwLayer.vue'

const auth = useAuthStore()
const progress = useProgressStore()
const toast = useToast()
const { t } = useI18n({ useScope: 'global' })

// Obiettivi: si controllano da soli quando cambia la lista (con una piccola attesa, così segnare tanti episodi
// di fila fa un solo controllo). Chi ne sblocca uno lo vede subito, come in Cardinal.
let wait = 0
watch(
  () => progress.stats,
  () => {
    clearTimeout(wait)
    wait = window.setTimeout(() => progress.check(), 1200)
  }
)
const badge = ref({ tier: 1, goal: 1 })
watch(
  () => progress.fresh,
  (list) => {
    if (!list.length) return
    const top = list.reduce((a, b) => (b.tier > a.tier ? b : a))
    const pts = list.reduce((a, b) => a + POINTS[b.tier], 0)
    badge.value = { tier: top.tier, goal: top.goal }
    toast.add({
      group: 'achv',
      summary: list.length > 1 ? t('profile.achv.toastMany', { n: list.length, p: pts }) : t('profile.achv.toastOne', { p: pts }),
      detail: t(`profile.achv.lv.${top.id}.n`),
      life: 5000,
      closable: false,
    })
  }
)
</script>

<template>
  <div class="backdrop" aria-hidden="true">
    <div class="bd-glow"></div>
    <div class="bd-screens"></div>
    <div class="bd-floor"></div>
  </div>
  <div id="app-shell">
    <AppNav v-if="auth.isAuthenticated" />
    <main :class="{ 'with-nav': auth.isAuthenticated }">
      <RouterView v-slot="{ Component }">
        <KeepAlive :include="['HomeView', 'SearchView', 'ChatView']">
          <component :is="Component" />
        </KeepAlive>
      </RouterView>
    </main>
    <Toast />
    <Toast group="achv" position="bottom-center" class="achv-toasts">
      <template #message="{ message }">
        <div class="achv-toast">
          <AchvBadge :tier="badge.tier" :goal="badge.goal" on />
          <span><small>{{ message.summary }}</small><b>{{ message.detail }}</b></span>
        </div>
      </template>
    </Toast>
    <ConfirmDialog />
    <NsfwLayer v-if="auth.isAuthenticated" />
  </div>
</template>

<style scoped>
#app-shell {
  min-height: calc(100dvh - var(--top-h));
  display: flex;
  flex-direction: column;
}

main {
  flex: 1;
}

main.with-nav {
  padding-bottom: calc(112px + env(safe-area-inset-bottom));
}

@media (min-width: 861px) {
  main.with-nav {
    padding-bottom: 40px;
  }
}
</style>
