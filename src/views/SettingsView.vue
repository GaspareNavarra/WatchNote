<script setup lang="ts">
// Impostazioni, come Sistema in Cardinal: una sola pagina con tutto già in mostra, divisa in sezioni.
// Il profilo è solo il profilo dello spettatore; qui c'è tutto il resto (aspetto, preferenze, account, app).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNsfwStore } from '../stores/nsfw'
import SetNsfw from '../components/settings/SetNsfw.vue'
import SetLook from '../components/settings/SetLook.vue'
import SetPrefs from '../components/settings/SetPrefs.vue'
import SetAccount from '../components/settings/SetAccount.vue'
import SetApp from '../components/settings/SetApp.vue'

const { t } = useI18n({ useScope: 'global' })

const nsfw = useNsfwStore()

const BASE = [
  { id: 'set-look', key: 'look', is: SetLook },
  { id: 'set-prefs', key: 'prefs', is: SetPrefs },
  { id: 'set-account', key: 'account', is: SetAccount },
  { id: 'set-app', key: 'app', is: SetApp },
]
// in modalità +18 in cima c'è la sua sezione
const SECTIONS = computed(() => (nsfw.on ? [{ id: 'set-n18', key: 'n18', is: SetNsfw }, ...BASE] : BASE))
</script>

<template>
  <div class="page">
    <section class="sys">
      <div class="sys-head">
        <h1 class="h-title">{{ t('settings.title') }}</h1>
        <p class="pf-sub">{{ t('settings.sys.lead') }}</p>
      </div>
      <section v-for="s in SECTIONS" :id="s.id" :key="s.id" class="sys-sec" :aria-labelledby="`${s.id}-h`">
        <div class="sec-head"><h2 :id="`${s.id}-h`" class="h-sec">{{ t(`settings.sys.${s.key}`) }}</h2></div>
        <component :is="s.is" />
      </section>
    </section>
  </div>
</template>

<style scoped>
.page {
  max-width: 1320px;
  margin: 0 auto;
  padding: calc(1.25rem + env(safe-area-inset-top)) 1.25rem 1.25rem;
}
@media (min-width: 861px) {
  .page {
    max-width: none;
    padding-inline: var(--page-x);
  }
}
</style>
