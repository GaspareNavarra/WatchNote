<script setup lang="ts">
// Il livello dentro l'intestazione: cerchio col numero, titolo, barra verso il prossimo livello.
// Toccandolo si va agli obiettivi; in modifica è uguale ma non si tocca.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProgressStore } from '../../stores/progress'
import { ACHIEVEMENTS, CAP } from '../../lib/profile/achievements'
import { useFmt } from '../../lib/profile/fmt'

defineProps<{ fixed?: boolean }>()
const emit = defineEmits<{ jump: [] }>()
const { t } = useI18n({ useScope: 'global' })
const { num: fmt } = useFmt()
const progress = useProgressStore()
const lv = computed(() => progress.level)
const unlocked = computed(() => ACHIEVEMENTS.filter((x) => progress.got[x.id]).length)
const f = computed(() => (lv.value.to ? (lv.value.points - lv.value.from) / (lv.value.to - lv.value.from) : 1))
const rank = computed(() => t(`profile.rank.r${lv.value.rank}`))
</script>

<template>
  <div class="lv-main prof-lv">
    <span class="lv-num mono" aria-hidden="true">{{ lv.L }}</span>
    <component
      :is="fixed ? 'div' : 'button'"
      :type="fixed ? undefined : 'button'"
      class="lv-t"
      :class="{ 'prof-lv-go': !fixed }"
      :aria-label="fixed ? undefined : t('profile.level.go', { L: lv.L, rank })"
      @click="!fixed && emit('jump')"
    >
      <small>{{ t('profile.level.line', { L: lv.L, cap: CAP, n: unlocked, all: ACHIEVEMENTS.length }) }}</small>
      <b>{{ rank }}</b>
      <span class="pf-prog big" aria-hidden="true"><i :style="{ '--f': f.toFixed(3) }" /></span>
      <small class="mono">{{
        lv.to
          ? t('profile.level.pts', { p: fmt(lv.points), left: fmt(lv.to - lv.points), next: lv.L + 1 })
          : t('profile.level.max', { p: fmt(lv.points) })
      }}</small>
    </component>
  </div>
</template>
