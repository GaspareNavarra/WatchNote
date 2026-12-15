<script setup lang="ts">
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
import { useAuthStore } from './stores/auth'
import AppNav from './components/AppNav.vue'

const auth = useAuthStore()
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
    <ConfirmDialog />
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
