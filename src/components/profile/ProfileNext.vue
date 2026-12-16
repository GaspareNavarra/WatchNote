<script setup lang="ts">
// Prossimi traguardi: i tre livelli bloccati più vicini (non segreti), come in Cardinal.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProgressStore } from '../../stores/progress'
import { POINTS, nearest } from '../../lib/profile/achievements'
import { useFmt } from '../../lib/profile/fmt'
import AchvBadge from './AchvBadge.vue'
import { vReveal } from '../../lib/fx'

const emit = defineEmits<{ track: [string]; all: [] }>()
const { t } = useI18n({ useScope: 'global' })
const f = useFmt()
const progress = useProgressStore()
const near = computed(() => nearest(progress.stats, progress.got))
</script>

<template>
  <section v-if="near.length" class="prof-next" aria-labelledby="nx-h">
    <div class="sec-head">
      <h2 id="nx-h" class="h-sec">{{ t('profile.next.title') }}</h2>
      <button class="pf-btn ghost" type="button" @click="emit('all')">{{ t('profile.next.all') }}</button>
    </div>
    <ul v-reveal class="nx-list rv-list">
      <li v-for="({ t: tr, s }, i) in near" :key="tr.id" :style="{ '--k': i }">
        <button type="button" class="achv-next glass" @click="emit('track', tr.id)">
          <AchvBadge :tier="s.next!.tier" :goal="s.next!.goal" />
          <span>
            <b>{{ t(`profile.achv.lv.${s.next!.id}.n`) }}</b>
            <small>{{ t(`profile.achv.lv.${s.next!.id}.d`) }}</small>
            <span class="pf-prog" aria-hidden="true"><i :style="{ '--f': s.frac.toFixed(3) }" /></span>
            <small class="mono">{{ t('profile.next.pts', { v: f.num(Math.min(s.v, s.next!.goal)), goal: f.num(s.next!.goal), p: POINTS[s.next!.tier] }) }}</small>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>
