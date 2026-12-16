<script setup lang="ts">
// Pannello di un percorso, come in Cardinal: tutti i livelli (data di sblocco o quanto manca) e, dove si può,
// i titoli su cui lavorare per il prossimo, con il link alla scheda.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useProgressStore } from '../../stores/progress'
import { POINTS, TRACKS, trackState, type Track } from '../../lib/profile/achievements'
import { infos } from '../../lib/profile/library'
import { useFmt } from '../../lib/profile/fmt'
import type { TitleRow } from '../../types/database'
import PfDialog from './PfDialog.vue'
import AchvBadge from './AchvBadge.vue'

const props = defineProps<{ track: string | null }>()
const emit = defineEmits<{ 'update:track': [string | null] }>()
const { t } = useI18n({ useScope: 'global' })
const f = useFmt()
const router = useRouter()
const progress = useProgressStore()

const open = computed({
  get: () => !!props.track,
  set: (v) => !v && emit('update:track', null),
})
const tr = computed<Track | undefined>(() => TRACKS.find((x) => x.id === props.track))
const s = computed(() => (tr.value ? trackState(tr.value, progress.stats, progress.got) : null))
const title = computed(() => (!tr.value ? '' : s.value?.hidden ? t('profile.achv.secret') : t(`profile.achv.track.${tr.value.id}`)))

/* titoli su cui lavorare per il prossimo livello */
const hints = computed(() => {
  const x = tr.value
  if (!x || !s.value?.next || s.value.hidden) return null
  const all = infos(progress.lib)
  const shows = all.filter((i) => i.t.type !== 'movie' && i.total)
  let head = ''
  let rows: { t: TitleRow; info: string }[] = []
  if (x.id === 'eps' || x.id === 'binge' || x.id === 'watchDays') {
    head = t('profile.achv.hint.toWatch')
    rows = shows.filter((i) => i.left).sort((a, b) => b.left - a.left).map((i) => ({ t: i.t, info: t('profile.achv.hint.eps', i.left) }))
  } else if (x.id === 'done' || x.id === 'longDone') {
    head = t('profile.achv.hint.closest')
    const goal = s.value.next.goal
    rows = shows
      .filter((i) => i.left && (x.id !== 'longDone' || i.total >= goal))
      .sort((a, b) => a.left - b.left)
      .map((i) => ({ t: i.t, info: t('profile.achv.hint.left', i.left) }))
  } else if (x.id === 'movies' || x.id === 'types') {
    head = t('profile.achv.hint.movies')
    rows = all.filter((i) => i.t.type === 'movie' && !i.watched).map((i) => ({ t: i.t, info: t('profile.stats.planned') }))
  } else if (x.id === 'started' || x.id === 'anime') {
    head = t('profile.achv.hint.started')
    rows = shows
      .filter((i) => !i.watched && (x.id !== 'anime' || i.t.type === 'anime'))
      .map((i) => ({ t: i.t, info: t('profile.achv.hint.eps', i.total) }))
  }
  return rows.length ? { head, rows: rows.slice(0, 6) } : null
})

function goTitle(row: TitleRow) {
  emit('update:track', null)
  router.push({ name: 'title-detail', params: { id: row.id } })
}
function goTo() {
  const g = tr.value?.go
  if (!g) return
  emit('update:track', null)
  router.push({ name: g.route, query: g.query })
}
</script>

<template>
  <PfDialog v-model:open="open" :title="title">
    <template v-if="tr && s">
      <p v-if="s.hidden" class="dl-t">{{ t('profile.achv.secretHint', { hint: t(`profile.achv.clue.${tr.id}`) }) }}</p>
      <p v-else class="dl-t">
        {{ t('profile.achv.now', { v: t(`profile.achv.unit.${tr.key}`, { n: f.num(s.v) }, s.v) }) }}
        <template v-if="tr.levels.length > 1">{{ t('profile.achv.taken', { a: s.done.length, b: tr.levels.length }) }}</template>
        <template v-if="tr.note"> {{ t(`profile.achv.note.${tr.id}`) }}</template>
      </p>
      <ol class="achv-ladder">
        <li v-for="l in tr.levels" :key="l.id" class="achv-row" :class="{ on: !!progress.got[l.id], cur: l === s.next }">
          <AchvBadge :tier="l.tier" :goal="l.goal" :on="!!progress.got[l.id]" :hidden="!!tr.secret && !progress.got[l.id]" />
          <span class="achv-t">
            <b>{{ tr.secret && !progress.got[l.id] ? '???' : t(`profile.achv.lv.${l.id}.n`) }}</b>
            <small>{{ tr.secret && !progress.got[l.id] ? t(`profile.achv.clue.${tr.id}`) : t(`profile.achv.lv.${l.id}.d`) }}</small>
            <small v-if="progress.got[l.id]" class="ok">{{ t('profile.achv.unlockedOn', { date: f.date(progress.got[l.id]) }) }}</small>
            <template v-else-if="!tr.secret">
              <span class="pf-prog" aria-hidden="true"><i :style="{ '--f': Math.min(1, s.v / l.goal).toFixed(3) }" /></span>
              <small class="mono">{{ f.num(Math.min(s.v, l.goal)) }}/{{ f.num(l.goal) }}</small>
            </template>
          </span>
          <span class="achv-pts mono">+{{ POINTS[l.tier] }}<small>{{ t(`profile.tier.t${l.tier}`) }}</small></span>
        </li>
      </ol>
      <template v-if="hints">
        <h3 class="h-sub">{{ hints.head }}</h3>
        <ul class="st-near">
          <li v-for="r in hints.rows" :key="r.t.id">
            <a role="link" tabindex="0" @click="goTitle(r.t)" @keydown.enter="goTitle(r.t)">{{ r.t.name }}</a><span>{{ r.info }}</span>
          </li>
        </ul>
      </template>
      <p v-if="tr.go && s.next" class="pf-row">
        <button type="button" class="pf-btn" @click="goTo">{{ t(`profile.achv.go.${tr.go.label}`) }}</button>
      </p>
    </template>
  </PfDialog>
</template>
