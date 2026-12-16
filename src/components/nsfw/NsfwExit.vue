<script setup lang="ts">
// Il gettone della modalità +18: lo stesso cartello dell'ingresso, in piccolo (come Cardinal). Toccato, chiude la modalità.
// Mentre il cartello grande è ancora sullo schermo resta nascosto: compare quando quello ci atterra sopra.
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNsfwStore } from '../../stores/nsfw'

const nsfw = useNsfwStore()
const { t } = useI18n({ useScope: 'global' })
const el = ref<HTMLButtonElement>()
onMounted(() => {
  if (el.value && document.querySelector('.n18-stamp')) el.value.style.opacity = '0'
})
</script>

<template>
  <button
    ref="el"
    type="button"
    class="nsfw-exit"
    data-nsfw-exit
    :title="t('n18.exit')"
    :aria-label="t('n18.exitAria')"
    @click="nsfw.set(false)"
  >
    <span class="n18-sign" aria-hidden="true"><span>+18</span></span>
  </button>
</template>
