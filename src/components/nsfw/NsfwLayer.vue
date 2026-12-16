<script setup lang="ts">
// Modalità +18: il pannello della maggiore età (solo la prima volta) e l'avviso a ogni cambio.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import { useNsfwStore } from '../../stores/nsfw'
import PfDialog from '../profile/PfDialog.vue'

const nsfw = useNsfwStore()
const toast = useToast()
const { t } = useI18n({ useScope: 'global' })

const open = computed({
  get: () => nsfw.asking,
  set: (v: boolean) => (nsfw.asking = v),
})

watch(
  () => nsfw.on,
  (on) => toast.add({ severity: on ? 'error' : 'info', summary: t(on ? 'n18.toastOn' : 'n18.toastOff'), life: 2500 })
)
</script>

<template>
  <PfDialog v-model:open="open" :title="t('n18.title')" cls="nsfw-dlg">
    <p>{{ t('n18.dlgText') }}</p>
    <p class="sys-hint">{{ t('n18.dlgHint') }}</p>
    <div class="pf-row">
      <button type="button" class="pf-btn primary n18-ok" @click="nsfw.confirmAge()">{{ t('n18.dlgOk') }}</button>
      <button type="button" class="pf-btn ghost" @click="open = false">{{ t('n18.dlgCancel') }}</button>
    </div>
  </PfDialog>
</template>
