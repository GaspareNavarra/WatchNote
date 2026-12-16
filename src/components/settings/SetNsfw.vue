<script setup lang="ts">
// La scheda "Modalità +18" (come in Cardinal): c'è solo mentre la modalità è attiva.
import { useI18n } from 'vue-i18n'
import { useNsfwStore } from '../../stores/nsfw'

const nsfw = useNsfwStore()
const { t } = useI18n({ useScope: 'global' })
</script>

<template>
  <div class="sys-grid">
    <div class="sys-card glass nsfw-card">
      <h3>{{ t('n18.cardTitle') }}</h3>
      <label class="c-switch">
        <span>{{ t('n18.merge') }}<small>{{ t('n18.mergeHint') }}</small></span>
        <input type="checkbox" :checked="nsfw.merge" @change="nsfw.setMerge(($event.target as HTMLInputElement).checked)" />
      </label>
      <p class="sys-hint">{{ t('n18.cardHint') }}</p>
      <div class="pf-row">
        <button type="button" class="pf-btn" @click="nsfw.set(false)">{{ t('n18.exit') }}</button>
      </div>
    </div>
  </div>
</template>
