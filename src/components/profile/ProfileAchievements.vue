<script setup lang="ts">
// Sezione Obiettivi, come in Cardinal: quanti presi per rarità, filtro (tutti, da fare, sbloccati), le categorie
// in colonne. Ogni percorso mostra l'emblema del livello più alto preso, i pallini dei livelli e quanto manca.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProgressStore } from '../../stores/progress'
import { useAuthStore } from '../../stores/auth'
import { ACHIEVEMENTS, CATS, POINTS, TRACKS, trackState, type Track } from '../../lib/profile/achievements'
import { useFmt } from '../../lib/profile/fmt'
import AchvBadge from './AchvBadge.vue'
import { vReveal } from '../../lib/fx'

const emit = defineEmits<{ track: [string] }>()
const { t } = useI18n({ useScope: 'global' })
const f = useFmt()
const progress = useProgressStore()
const auth = useAuthStore()

const filter = ref<'all' | 'todo' | 'done'>('all')
const unlocked = computed(() => ACHIEVEMENTS.filter((x) => progress.got[x.id]).length)
const states = computed(() => new Map(TRACKS.map((tr) => [tr.id, trackState(tr, progress.stats, progress.got)])))
// "Nuovo": sbloccati dopo l'ultima volta che hai visto questa sezione (per dispositivo)
const seenKey = () => `watchnote-achv-seen:${auth.user?.id ?? ''}`
const seenAt = Number(localStorage.getItem(seenKey())) || 0
onMounted(() => {
  try {
    localStorage.setItem(seenKey(), String(Date.now()))
  } catch {
    /* niente */
  }
})

const tiers = computed(() =>
  [1, 2, 3, 4, 5].map((k) => {
    const all = ACHIEVEMENTS.filter((x) => x.tier === k)
    return { k, n: all.filter((x) => progress.got[x.id]).length, all: all.length }
  })
)
function card(tr: Track) {
  const s = states.value.get(tr.id)!
  const shown = s.top ?? s.next ?? tr.levels[0]
  const state = !s.next ? 'done' : s.done.length ? 'part' : 'none'
  const lvl = tr.levels.length > 1 ? t('profile.achv.of', { a: s.done.length, b: tr.levels.length }) : s.done.length ? t('profile.achv.unlocked') : t('profile.achv.locked')
  const name = s.hidden ? t('profile.achv.secret') : t(`profile.achv.lv.${(s.top ?? s.next)!.id}.n`)
  const sub = s.hidden
    ? t(`profile.achv.clue.${tr.id}`)
    : !s.next
      ? tr.levels.length > 1
        ? t('profile.achv.complete')
        : t(`profile.achv.lv.${s.top!.id}.d`)
      : s.top
        ? t('profile.achv.nextName', { name: t(`profile.achv.lv.${s.next.id}.n`) })
        : t(`profile.achv.lv.${s.next.id}.d`)
  const fresh = seenAt > 0 && s.done.some((l) => progress.got[l.id] > seenAt)
  return { tr, s, shown, state, lvl, name, sub, fresh }
}
const cats = computed(() =>
  CATS.map((c) => {
    const ts = TRACKS.filter((tr) => tr.cat === c)
    const cards = ts.map(card).filter((x) => filter.value === 'all' || (filter.value === 'done' ? x.state !== 'none' : x.state !== 'done'))
    return {
      c,
      cards,
      d: ts.reduce((a, tr) => a + states.value.get(tr.id)!.done.length, 0),
      all: ts.reduce((a, tr) => a + tr.levels.length, 0),
    }
  }).filter((x) => x.cards.length)
)
</script>

<template>
  <section class="prof-achv" aria-labelledby="achv-h">
    <div class="sec-head">
      <h2 id="achv-h" class="h-sec">{{ t('profile.achv.title') }}</h2>
      <p class="pf-sub">{{ t('profile.achv.sub', { n: unlocked, all: ACHIEVEMENTS.length }) }}</p>
    </div>
    <div v-reveal class="achv-level glass">
      <ul class="lv-tiers" :aria-label="t('profile.achv.tiers')">
        <li v-for="(x, i) in tiers" :key="x.k" :class="{ on: x.n }" :style="{ '--k': i }">
          <AchvBadge :tier="x.k" :goal="POINTS[x.k]" :soft="!!x.n" />
          <span><small>{{ t(`profile.tier.t${x.k}`) }}</small><b class="mono">{{ x.n }}/{{ x.all }}</b></span>
        </li>
      </ul>
    </div>
    <div class="pf-seg achv-filter" role="group" :aria-label="t('profile.achv.show')">
      <button v-for="k in ['all', 'todo', 'done'] as const" :key="k" type="button" :aria-pressed="filter === k" @click="filter = k">
        {{ t(`profile.achv.filter.${k}`) }}
      </button>
    </div>
    <div class="achv-cats">
      <div v-for="cat in cats" :key="cat.c" v-reveal class="achv-cat rv-list">
        <h3 class="h-sub">{{ t(`profile.achv.cat.${cat.c}`) }} <span class="mono">{{ cat.d }}/{{ cat.all }}</span></h3>
        <ul class="achv-grid">
          <li v-for="(x, i) in cat.cards" :key="x.tr.id" :style="{ '--k': i }">
            <button
              type="button"
              class="achv"
              :class="{ on: x.s.done.length, full: !x.s.next, secret: x.s.hidden }"
              :aria-label="t('profile.achv.details', { name: x.s.hidden ? t('profile.achv.secret') : t(`profile.achv.track.${x.tr.id}`), lvl: x.lvl })"
              @click="emit('track', x.tr.id)"
            >
              <AchvBadge :tier="x.shown.tier" :goal="x.shown.goal" :on="!!x.s.done.length" :hidden="x.s.hidden" />
              <span class="achv-t">
                <small class="achv-tr">{{ x.s.hidden ? t('profile.achv.secretShort') : t(`profile.achv.track.${x.tr.id}`) }}<span class="mono">{{ x.lvl }}</span></small>
                <b>{{ x.name }}</b>
                <span class="achv-sub">{{ x.sub }}</span>
                <span v-if="x.tr.levels.length > 1" class="achv-pips" aria-hidden="true">
                  <i v-for="l in x.tr.levels" :key="l.id" :class="[`t${l.tier}`, { on: progress.got[l.id] }]" />
                </span>
                <template v-if="x.s.next && !x.s.hidden">
                  <span class="pf-prog" aria-hidden="true"><i :style="{ '--f': x.s.frac.toFixed(3) }" /></span>
                  <small class="mono">{{ f.num(Math.min(x.s.v, x.s.next.goal)) }}/{{ f.num(x.s.next.goal) }}</small>
                </template>
              </span>
              <span v-if="x.fresh" class="achv-new">{{ t('profile.achv.fresh') }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="!cats.length" class="achv-none">{{ t('profile.achv.none') }}</p>
  </section>
</template>
