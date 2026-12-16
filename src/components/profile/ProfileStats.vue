<script setup lang="ts">
// Statistiche del profilo, come in Cardinal: numeri in fila, poi schede con anello, barre e grafici.
// Interattive: ogni dato si tocca e apre l'elenco dei titoli che conta; il grafico della lista si scorre col dito
// o col mouse (anche con le frecce) e dice il valore di ogni mese. Le barre crescono quando la scheda entra
// nello schermo.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useProgressStore } from '../../stores/progress'
import { useNsfwStore } from '../../stores/nsfw'
import { profileStats } from '../../lib/profile/stats'
import { ACHIEVEMENTS } from '../../lib/profile/achievements'
import { useFmt } from '../../lib/profile/fmt'
import type { TitleRow } from '../../types/database'
import PfDialog from './PfDialog.vue'

const { t } = useI18n({ useScope: 'global' })
const f = useFmt()
const router = useRouter()
const progress = useProgressStore()
const x = computed(() => profileStats(progress.viewLib))
const nsfw = useNsfwStore()
const unlocked = computed(() => ACHIEVEMENTS.filter((a) => progress.got[a.id]).length)
const pct = computed(() => (x.value.epTotal ? Math.round((x.value.epWatched / x.value.epTotal) * 100) : 0))
const C = 2 * Math.PI * 42
const monthsMax = computed(() => Math.max(...x.value.months.map((b) => b.n), 1))
const viewsYear = computed(() => x.value.months.reduce((a, b) => a + b.n, 0))
const typesMax = computed(() => Math.max(...x.value.types.map((r) => r.n), 1))
const topMax = computed(() => Math.max(...x.value.top.map((r) => r.n), 1))
const statusParts = computed(() => [
  { k: 'completed', cls: 'p1', list: x.value.completed },
  { k: 'watching', cls: 'p2', list: x.value.watching },
  { k: 'planned', cls: 'p3', list: x.value.planned },
  { k: 'dropped', cls: 'p4', list: x.value.dropped },
])
const epsN = (n: number) => t('profile.stats.epsN', n)

/* ---------------- elenchi dietro ai dati ---------------- */
interface Drill {
  title: string
  sub: string
  items: { t: TitleRow; info: string }[]
}
const drill = ref<Drill | null>(null)
const drillOpen = ref(false)
function openDrill(d: Drill) {
  drill.value = d
  drillOpen.value = true
}
function go(t: TitleRow) {
  drillOpen.value = false
  router.push({ name: 'title-detail', params: { id: t.id } })
}
const drillSeen = () =>
  openDrill({
    title: t('profile.stats.seen'),
    sub: t('profile.stats.drill.seen', { n: x.value.epWatched, t: x.value.watchedList.length }),
    items: x.value.watchedList.map((i) => ({ t: i.t, info: t('profile.stats.ofTotal', { a: i.watched, b: i.total }) })),
  })
const drillLeft = () =>
  openDrill({
    title: t('profile.stats.left'),
    sub: t('profile.stats.drill.left', { n: x.value.epLeft, t: x.value.leftList.length }),
    items: x.value.leftList.map((i) => ({ t: i.t, info: epsN(i.left) })),
  })
const drillStatus = (k: string, list: typeof x.value.completed) =>
  openDrill({
    title: t(`profile.stats.${k}`),
    sub: t('profile.stats.drill.status', { n: list.length }),
    items: list.map((i) => ({ t: i.t, info: i.t.type === 'movie' ? t('profile.stats.type.movie') : t('profile.stats.ofTotal', { a: i.watched, b: i.total }) })),
  })
const drillType = (r: (typeof x.value.types)[number]) =>
  openDrill({
    title: t(`profile.stats.type.${r.type}`),
    sub: t('profile.stats.drill.type', { n: r.n }),
    items: r.list.map((i) => ({ t: i.t, info: i.t.type === 'movie' ? t(`profile.stats.${i.watched ? 'completed' : 'planned'}`) : t('profile.stats.ofTotal', { a: i.watched, b: i.total }) })),
  })
const drillMonth = (b: (typeof x.value.months)[number]) =>
  openDrill({
    title: t('profile.stats.drill.month', { month: f.month(b.y, b.m) }),
    sub: t('profile.stats.drill.monthSub', { n: b.n, t: b.list.length }),
    items: b.list.map((e) => ({ t: e.t, info: t('profile.stats.viewsN', e.n) })),
  })

/* ---------------- crescita: linea con l'area sotto ---------------- */
const line = computed(() => {
  const g = x.value.growth
  const max = Math.max(...g.map((b) => b.total), 1)
  const min = Math.min(...g.map((b) => b.total))
  const lo = Math.max(0, min - Math.ceil((max - min) * 0.25) - 1)
  const X = (i: number) => (i / (g.length - 1)) * 100
  const Y = (v: number) => 94 - ((v - lo) / (max - lo || 1)) * 80
  return { g, X, Y, pts: g.map((b, i) => `${X(i).toFixed(2)},${Y(b.total).toFixed(2)}`).join(' ') }
})
const grew = computed(() => x.value.growth.at(-1)!.total - x.value.growth[0].total)
const scrub = ref(-1)
const lineEl = ref<HTMLElement>()
function at(e: PointerEvent) {
  const r = lineEl.value!.getBoundingClientRect()
  scrub.value = Math.max(0, Math.min(11, Math.round(((e.clientX - r.left) / r.width) * 11)))
}
function onMove(e: PointerEvent) {
  if (e.pointerType === 'mouse' || e.buttons) at(e)
}
function onKey(e: KeyboardEvent) {
  const i = scrub.value < 0 ? 11 : scrub.value
  const k = ({ ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: 11 } as Record<string, number>)[e.key]
  if (k === undefined) return
  e.preventDefault()
  scrub.value = Math.max(0, Math.min(11, k))
}
const tip = computed(() => {
  const i = scrub.value
  if (i < 0) return null
  const b = line.value.g[i]
  const xx = line.value.X(i)
  const yy = line.value.Y(b.total)
  return { x: xx, y: yy, n: b.total, label: f.month(b.y, b.m), below: yy < 45, side: xx < 18 ? 'l' : xx > 82 ? 'r' : '' }
})
const offTap = (e: PointerEvent) => {
  if (lineEl.value && !lineEl.value.contains(e.target as Node) && document.activeElement !== lineEl.value) scrub.value = -1
}

/* ---------------- entrata delle schede ----------------
   Quali schede sono già entrate lo tiene Vue (on), così ridisegnando la pagina non tornano vuote. */
const grid = ref<HTMLElement>()
const anim = ref(false)
const on = ref(new Set<string>())
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)
const mark = (k: string) => {
  if (on.value.has(k)) return
  const s = new Set(on.value)
  s.add(k)
  on.value = s
}
let io: IntersectionObserver | null = null
async function observe() {
  await nextTick()
  const cards = [...(grid.value?.querySelectorAll<HTMLElement>('.st-card[data-card]') ?? [])]
  if (reduce) return cards.forEach((c) => mark(c.dataset.card!))
  io ??= new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          mark((e.target as HTMLElement).dataset.card!)
          io?.unobserve(e.target)
        }
      }),
    { rootMargin: '0px 0px -12% 0px' }
  )
  for (const c of cards) {
    const k = c.dataset.card!
    if (on.value.has(k)) continue
    const r = c.getBoundingClientRect()
    if (!anim.value && r.top < innerHeight && r.bottom > 0) mark(k)
    else io.observe(c)
  }
  if (cards.length) anim.value = true
}
watch(x, observe)
onMounted(() => {
  document.addEventListener('pointerdown', offTap)
  observe()
})
onBeforeUnmount(() => {
  io?.disconnect()
  document.removeEventListener('pointerdown', offTap)
})
</script>

<template>
  <section class="prof-num" aria-labelledby="num-h">
    <div class="sec-head">
      <h2 id="num-h" class="h-sec">{{ nsfw.on ? t('profile.stats.title18') : t('profile.stats.title') }}</h2>
      <p class="pf-sub">{{ nsfw.on ? t('profile.stats.sub18') : x.titles ? t('profile.stats.sub') : t('profile.stats.subEmpty') }}</p>
    </div>
    <dl class="facts">
      <div><dt>{{ t('profile.stats.facts.titles') }}</dt><dd class="mono">{{ f.num(x.titles) }}</dd></div>
      <div><dt>{{ t('profile.stats.facts.eps') }}</dt><dd class="mono">{{ f.num(x.epWatched) }}</dd></div>
      <div><dt>{{ t('profile.stats.facts.movies') }}</dt><dd class="mono">{{ f.num(x.moviesSeen) }}</dd></div>
      <div><dt>{{ t('profile.stats.facts.done') }}</dt><dd class="mono">{{ f.num(x.completed.length) }}</dd></div>
      <div><dt>{{ t('profile.stats.facts.watching') }}</dt><dd class="mono">{{ f.num(x.watching.length) }}</dd></div>
      <div><dt>{{ t('profile.stats.facts.achv') }}</dt><dd class="mono">{{ unlocked }}/{{ ACHIEVEMENTS.length }}</dd></div>
    </dl>
    <p v-if="!x.titles" class="st-note">{{ t('profile.stats.empty') }}</p>

    <div v-else ref="grid" class="st-grid" :class="{ 'st-anim': anim }">
      <article v-if="x.epTotal" data-card="ring" :class="{ 'st-on': on.has('ring') }" class="st-card glass">
        <h3 class="h-sub">{{ t('profile.stats.viewing') }}</h3>
        <div class="st-read">
          <div class="st-ring" role="img" :aria-label="t('profile.stats.pct', { p: pct })">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle class="st-ring-bg" cx="50" cy="50" r="42" />
              <circle class="st-ring-fg" cx="50" cy="50" r="42" :stroke-dasharray="`${((pct / 100) * C).toFixed(1)} ${C.toFixed(1)}`" />
            </svg>
            <span class="st-hero" aria-hidden="true"><b class="mono">{{ pct }}%</b><small>{{ t('profile.stats.pctShort') }}</small></span>
          </div>
          <ul class="st-legend">
            <li>
              <button type="button" class="st-k st-tile p1" data-k="seen" :disabled="!x.epWatched" @click="drillSeen">
                <i class="st-fill" aria-hidden="true" :style="{ '--f': (x.epWatched / x.epTotal).toFixed(3) }" />
                <span class="st-tn">{{ t('profile.stats.seen') }}</span><b class="mono">{{ f.num(x.epWatched) }}</b>
              </button>
            </li>
            <li>
              <button type="button" class="st-k st-tile p4" data-k="left" :disabled="!x.epLeft" @click="drillLeft">
                <i class="st-fill" aria-hidden="true" :style="{ '--f': (x.epLeft / x.epTotal).toFixed(3) }" />
                <span class="st-tn">{{ t('profile.stats.left') }}</span><b class="mono">{{ f.num(x.epLeft) }}</b>
              </button>
            </li>
          </ul>
        </div>
        <p class="st-note">{{ t('profile.stats.onEps', { n: f.num(x.epTotal) }) }}</p>
      </article>

      <article data-card="status" :class="{ 'st-on': on.has('status') }" class="st-card glass">
        <h3 class="h-sub">{{ t('profile.stats.status') }}</h3>
        <div class="st-split" aria-hidden="true">
          <template v-for="(p, i) in statusParts" :key="p.k">
            <i v-if="p.list.length" :class="p.cls" :style="{ flexGrow: p.list.length, '--i': i }" />
          </template>
        </div>
        <ul class="st-dl">
          <li v-for="p in statusParts" :key="p.k">
            <button type="button" class="st-k st-tile" :class="p.cls" :data-k="p.k" :disabled="!p.list.length" @click="drillStatus(p.k, p.list)">
              <i class="st-fill" aria-hidden="true" :style="{ '--f': (p.list.length / x.titles).toFixed(3) }" />
              <span class="st-tn">{{ t(`profile.stats.${p.k}`) }}</span><b class="mono">{{ p.list.length }}</b>
            </button>
          </li>
        </ul>
        <p class="st-note">{{ t('profile.stats.statusNote') }}</p>
      </article>

      <article v-if="x.near.length" data-card="near" :class="{ 'st-on': on.has('near') }" class="st-card glass st-wide">
        <h3 class="h-sub">{{ t('profile.stats.near') }}</h3>
        <ul class="st-near">
          <li v-for="i in x.near.slice(0, 6)" :key="i.t.id">
            <a role="link" tabindex="0" @click="go(i.t)" @keydown.enter="go(i.t)">{{ i.t.name }}</a>
            <span>{{ t('profile.achv.hint.left', i.left) }}</span>
          </li>
        </ul>
        <p class="st-note">{{ t('profile.stats.nearNote') }}</p>
      </article>

      <article data-card="types" :class="{ 'st-on': on.has('types') }" class="st-card glass">
        <h3 class="h-sub">{{ t('profile.stats.types') }}</h3>
        <ul class="st-bars">
          <li v-for="(r, i) in x.types" :key="r.type">
            <button type="button" class="st-k st-bar" :disabled="!r.n" @click="drillType(r)">
              <span class="st-bn">{{ t(`profile.stats.type.${r.type}`) }}</span><span class="st-bv mono">{{ r.n }}</span>
              <span class="st-track" aria-hidden="true"><i :style="{ width: `${Math.max((r.n / typesMax) * 100, 2)}%`, '--i': i }" /></span>
            </button>
          </li>
        </ul>
        <p class="st-note">{{ t('profile.stats.typesNote') }}</p>
      </article>

      <article v-if="x.top.length" data-card="top" :class="{ 'st-on': on.has('top') }" class="st-card glass">
        <h3 class="h-sub">{{ t('profile.stats.top') }}</h3>
        <ul class="st-bars">
          <li v-for="(r, i) in x.top" :key="r.i.t.id">
            <button type="button" class="st-k st-bar" @click="go(r.i.t)">
              <span class="st-bn">{{ r.i.t.name }}</span><span class="st-bv mono">{{ r.n }}</span>
              <span class="st-track" aria-hidden="true"><i :style="{ width: `${Math.max((r.n / topMax) * 100, 2)}%`, '--i': i }" /></span>
            </button>
          </li>
        </ul>
        <p class="st-note">{{ t('profile.stats.topNote') }}</p>
      </article>

      <article data-card="growth" :class="{ 'st-on': on.has('growth') }" class="st-card glass st-half">
        <h3 class="h-sub">{{ t('profile.stats.growth') }}</h3>
        <div
          ref="lineEl"
          class="st-line"
          :class="{ scrub: scrub >= 0 }"
          tabindex="0"
          role="slider"
          :aria-label="t('profile.stats.lineLabel')"
          aria-valuemin="0"
          aria-valuemax="11"
          :aria-valuenow="scrub < 0 ? 11 : scrub"
          :aria-valuetext="tip ? `${tip.label}: ${tip.n}` : undefined"
          @pointerdown="at"
          @pointermove="onMove"
          @pointerleave="(e) => e.pointerType === 'mouse' && (scrub = -1)"
          @focus="scrub < 0 && (scrub = 11)"
          @blur="scrub = -1"
          @keydown="onKey"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon class="st-area" :points="`0,100 ${line.pts} 100,100`" />
            <polyline class="st-stroke" :points="line.pts" />
          </svg>
          <span class="st-dot" :style="{ top: `${line.Y(line.g[11].total).toFixed(2)}%` }" aria-hidden="true" />
          <span class="st-lv end mono" :style="{ top: `${line.Y(line.g[11].total).toFixed(2)}%` }" aria-hidden="true">{{ line.g[11].total }}</span>
          <span class="st-lv start mono" :style="{ top: `${line.Y(line.g[0].total).toFixed(2)}%` }" aria-hidden="true">{{ line.g[0].total }}</span>
          <span class="st-guide" :style="tip ? { left: `${tip.x}%` } : {}" aria-hidden="true" />
          <span class="st-pin" :style="tip ? { left: `${tip.x}%`, top: `${tip.y}%` } : {}" aria-hidden="true" />
          <span class="st-tip" :class="{ below: tip?.below }" :data-side="tip?.side" :style="tip ? { left: `${tip.x}%`, top: `${tip.y}%` } : {}" aria-hidden="true">
            <template v-if="tip"><span><b class="mono">{{ tip.n }}</b></span><small>{{ tip.label }}</small></template>
          </span>
        </div>
        <ol class="st-axis" aria-hidden="true">
          <li v-for="b in line.g" :key="`${b.y}-${b.m}`">{{ f.monthShort(b.m) }}</li>
        </ol>
        <p class="st-note">{{ t('profile.stats.growthNote', { n: grew > 0 ? t('profile.stats.grew', grew) : t('profile.stats.grewNone') }) }}</p>
      </article>

      <article v-if="viewsYear" data-card="monthly" :class="{ 'st-on': on.has('monthly') }" class="st-card glass st-half">
        <h3 class="h-sub">{{ t('profile.stats.monthly') }}</h3>
        <ol class="st-cols">
          <li v-for="(b, i) in x.months" :key="`${b.y}-${b.m}`">
            <button type="button" class="st-k st-colb" :disabled="!b.n" :aria-label="`${f.month(b.y, b.m)}: ${b.n}`" @click="drillMonth(b)">
              <span class="st-col"><span class="st-cv mono">{{ b.n || '' }}</span><i aria-hidden="true" :style="{ height: `${b.n ? Math.max((b.n / monthsMax) * 100, 4) : 0}%`, '--i': i }" /></span>
              <span class="st-cm">{{ f.monthShort(b.m) }}</span>
            </button>
          </li>
        </ol>
        <p class="st-note">{{ t('profile.stats.monthlyNote', { n: f.num(viewsYear) }) }}</p>
      </article>
    </div>
  </section>

  <PfDialog v-model:open="drillOpen" :title="drill?.title ?? ''">
    <template v-if="drill">
      <p class="dl-t">{{ drill.sub }}</p>
      <ul class="st-near">
        <li v-for="it in drill.items" :key="it.t.id">
          <a role="link" tabindex="0" @click="go(it.t)" @keydown.enter="go(it.t)">{{ it.t.name }}</a><span>{{ it.info }}</span>
        </li>
      </ul>
    </template>
  </PfDialog>
</template>
