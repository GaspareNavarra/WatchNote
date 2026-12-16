<script setup lang="ts">
// Il visore di un riepilogo, come in Cardinal: schede a tutto schermo da sfogliare (tocco a destra o a sinistra,
// frecce, scorrimento automatico che si ferma tenendo premuto). L'ultima scheda è la card verticale da
// condividere (lib/profile/card.ts), con l'anteprima già disegnata.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import type { Edition, WrappedData } from '../../lib/profile/wrapped'
import { useFmt } from '../../lib/profile/fmt'
import { shareCanvas, storyCard } from '../../lib/profile/card'

const props = defineProps<{ edition: Edition; data: WrappedData }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n({ useScope: 'global' })
const toast = useToast()
const f = useFmt()
const STEP = 6500
const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const e = props.edition
const d = props.data
const title = t(`profile.wr.${e.kind}`, { Y: e.Y })
const mine = t(e.kind === 'anno' ? 'profile.wr.mineAnno' : 'profile.wr.mineEstate', { Y: e.Y })
const period = t(e.kind === 'anno' ? 'profile.wr.periodAnno' : 'profile.wr.periodEstate', { Y: e.Y })
const initials = Array.from({ length: e.months }, (_, m) => f.monthShort(m).slice(0, 1).toUpperCase())
const epsMax = Math.max(...d.epsM, 1)
const allViews = d.eps + d.movies
const typeOrder = (['series', 'anime', 'movie'] as const).filter((k) => d.types[k]).sort((a, b) => d.types[b] - d.types[a])

const slides = computed(() => {
  const s: string[] = ['intro', 'eps']
  if (d.movies) s.push('movies')
  if (d.fresh) s.push('fresh')
  if (d.top[0]) s.push('top')
  if (typeOrder.length) s.push('taste')
  if (d.days) s.push('streak')
  if (d.nDone || d.achv) s.push('goals')
  s.push('persona', 'card')
  return s
})
const personaText = computed(() => {
  const p = d.persona
  const n = { maratoneta: d.busy?.n ?? 0, completista: d.nDone, cinefilo: d.movies, otaku: d.types.anime, costante: d.streak }[p] ?? 0
  return t(`profile.wr.persona.${p}.d`, { n, title: d.top[0]?.title ?? '' })
})
const topWhat = computed(() => {
  const x = d.top[0]
  if (!x) return ''
  return x.type === 'movie' ? t('profile.wr.slide.topMovie', x.m) : t('profile.wr.slide.topEps', x.e)
})

const dlg = ref<HTMLDialogElement>()
const i = ref(0)
const bars = ref<HTMLElement[]>([])
let timer = 0
let paused = false
let t0 = 0
let left = STEP
let downAt = 0

function show(k: number) {
  if (k < 0) k = 0
  if (k >= slides.value.length) return
  i.value = k
  bars.value.forEach((b, n) => {
    b.getAnimations().forEach((a) => a.cancel())
    b.style.transform = n < k ? 'scaleX(1)' : 'scaleX(0)'
  })
  run(STEP)
}
function run(ms: number) {
  clearTimeout(timer)
  left = ms
  t0 = performance.now()
  const b = bars.value[i.value]
  if (!b) return
  if (i.value >= slides.value.length - 1) {
    b.style.transform = 'scaleX(1)'
    return
  }
  if (motion) b.animate([{ transform: `scaleX(${1 - ms / STEP})` }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' })
  else b.style.transform = 'scaleX(1)'
  timer = window.setTimeout(() => show(i.value + 1), ms)
}
function pause() {
  if (paused) return
  paused = true
  clearTimeout(timer)
  left -= performance.now() - t0
  bars.value[i.value]?.getAnimations().forEach((a) => a.pause())
}
function resume() {
  if (!paused) return
  paused = false
  bars.value[i.value]?.getAnimations().forEach((a) => a.cancel())
  run(Math.max(200, left))
}
function onDown(ev: PointerEvent) {
  if ((ev.target as Element).closest('.yr-nav')) {
    downAt = performance.now()
    pause()
  }
}
function onUp() {
  if (paused) setTimeout(resume, 0)
}
// tenendo premuto la scheda si ferma, e lasciando non si va avanti
function nav(step: number) {
  if (performance.now() - downAt > 350 && downAt) {
    downAt = 0
    return
  }
  downAt = 0
  show(i.value + step)
}
function onKey(ev: KeyboardEvent) {
  if (ev.key === 'ArrowRight') {
    ev.preventDefault()
    show(i.value + 1)
  } else if (ev.key === 'ArrowLeft') {
    ev.preventDefault()
    show(i.value - 1)
  }
}

// la card si disegna subito, mentre si sfogliano le schede
let card: HTMLCanvasElement | null = null
const cardUrl = ref('')
const sharing = ref(false)
onMounted(async () => {
  dlg.value?.showModal()
  await nextTick()
  show(0)
  try {
    card = await storyCard(e, d, t)
    const blob = await new Promise<Blob | null>((r) => card!.toBlob(r, 'image/png'))
    if (blob && dlg.value?.isConnected) cardUrl.value = URL.createObjectURL(blob)
  } catch {
    /* la card non è indispensabile */
  }
})
async function share() {
  if (!card) return
  sharing.value = true
  const r = await shareCanvas(card, `watchnote-${e.id}.png`, t('profile.wr.card.text', { name: mine }))
  if (r === 'downloaded') toast.add({ severity: 'success', summary: t('profile.wr.card.shared'), life: 2500 })
  if (r === 'failed') toast.add({ severity: 'error', summary: t('profile.wr.card.fail'), life: 3000 })
  sharing.value = false
}
function close() {
  clearTimeout(timer)
  dlg.value?.close()
  emit('close')
}
onBeforeUnmount(() => {
  clearTimeout(timer)
  if (cardUrl.value) URL.revokeObjectURL(cardUrl.value)
})
const at = (k: string) => slides.value[i.value] === k
</script>

<template>
  <Teleport to="body">
    <dialog ref="dlg" class="yr-dlg" :aria-label="title" @cancel.prevent="close" @keydown="onKey" @pointerdown="onDown" @pointerup="onUp">
      <div class="yr-in">
        <div class="yr-prog" aria-hidden="true">
          <i v-for="(s, n) in slides" :key="s"><b :ref="(el) => (bars[n] = el as HTMLElement)" /></i>
        </div>
        <button class="pf-btn ghost dl-x yr-x" type="button" :aria-label="t('profile.close')" @click="close">
          <svg class="pf-ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>

        <section
          v-for="(s, n) in slides"
          v-show="n === i"
          :key="s"
          class="yr-slide"
          :class="{ in: n === i }"
          :data-v="s"
          aria-roledescription="slide"
          :aria-label="t('profile.wr.slide.of', { i: n + 1, n: slides.length })"
        >
          <span class="yr-orb a" aria-hidden="true" /><span class="yr-orb b" aria-hidden="true" />
          <template v-if="s === 'intro'">
            <span class="yr-ghost" aria-hidden="true">{{ e.Y }}</span>
            <small>{{ d.who }}</small>
            <h2 class="yr-big">{{ title }}</h2>
            <p>{{ period }}. {{ allViews || d.fresh ? t('profile.wr.slide.introBusy') : t('profile.wr.slide.introQuiet') }}</p>
            <p class="yr-hint">{{ t('profile.wr.slide.hint') }}</p>
          </template>
          <template v-else-if="s === 'eps'">
            <template v-if="d.eps">
              <small>{{ t('profile.wr.slide.eps') }}</small>
              <b class="yr-num">{{ f.num(d.eps) }}</b>
              <p>
                {{ t('profile.wr.slide.epsP', { t: d.titles }, d.eps) }}
                <template v-if="d.bestEps >= 0">{{ t('profile.wr.slide.bestMonth', { month: f.monthName(d.bestEps), n: d.epsM[d.bestEps] }) }}</template>
              </p>
              <ol class="yr-bars" :style="{ '--n': e.months }" aria-hidden="true">
                <li v-for="(v, m) in d.epsM" :key="m" :class="{ on: m === d.bestEps }">
                  <em>{{ v || '' }}</em><i :style="{ '--h': (v / epsMax).toFixed(3), '--i': m }" /><span>{{ initials[m] }}</span>
                </li>
              </ol>
              <p v-if="d.first" class="yr-foot">
                {{
                  d.first.s != null
                    ? t('profile.wr.slide.firstEp', { title: d.first.title, s: d.first.s, e: d.first.n, date: f.day(d.first.t) })
                    : t('profile.wr.slide.firstMovie', { title: d.first.title, date: f.day(d.first.t) })
                }}
              </p>
            </template>
            <template v-else>
              <small>{{ t('profile.wr.slide.eps') }}</small>
              <h2 class="yr-big yr-mid">{{ t('profile.wr.slide.noEps') }}</h2>
              <p>{{ t('profile.wr.slide.noEpsP') }}</p>
            </template>
          </template>
          <template v-else-if="s === 'movies'">
            <small>{{ t('profile.wr.slide.movies') }}</small>
            <b class="yr-num">{{ d.movies }}</b>
            <p>{{ t('profile.wr.slide.moviesP', d.movies) }}</p>
          </template>
          <template v-else-if="s === 'fresh'">
            <small>{{ t('profile.wr.slide.fresh') }}</small>
            <b class="yr-num">{{ d.fresh }}</b>
            <p>{{ t('profile.wr.slide.freshP', d.fresh) }}</p>
            <div class="yr-covers" aria-hidden="true">
              <template v-for="(c, k) in d.freshCovers" :key="c.id">
                <img v-if="c.thumb" :src="c.thumb" alt="" :style="{ '--i': k }" />
                <i v-else :style="{ '--i': k }" />
              </template>
            </div>
          </template>
          <template v-else-if="s === 'top' && d.top[0]">
            <small>{{ t('profile.wr.slide.top') }}</small>
            <div class="yr-hero">
              <img v-if="d.top[0].thumb" class="yr-hero-cv" :src="d.top[0].thumb" alt="" />
              <i v-else class="yr-hero-cv" />
            </div>
            <h2 class="yr-big yr-mid">{{ d.top[0].title }}</h2>
            <p>{{ t('profile.wr.slide.topP', { what: topWhat }) }}</p>
            <ol v-if="d.top.length > 1" class="yr-rank">
              <li v-for="(c, k) in d.top.slice(1)" :key="c.id">
                <span class="mono">{{ k + 2 }}</span>
                <img v-if="c.thumb" class="yr-rank-cv" :src="c.thumb" alt="" />
                <i v-else class="yr-rank-cv" />
                <b>{{ c.title }}</b>
              </li>
            </ol>
          </template>
          <template v-else-if="s === 'taste'">
            <small>{{ t('profile.wr.slide.taste') }}</small>
            <h2 class="yr-big yr-mid">{{ t(`profile.stats.type.${typeOrder[0]}`) }}</h2>
            <p>{{ t('profile.wr.slide.tasteP') }}</p>
            <ul class="yr-types">
              <li v-for="(k, n) in typeOrder" :key="k" :class="{ on: n === 0 }">
                <span>{{ t(`profile.stats.type.${k}`) }}</span><b>{{ d.types[k] }}</b>
                <span class="pf-prog" aria-hidden="true"><i :style="{ '--f': (d.types[k] / allViews).toFixed(3) }" /></span>
              </li>
            </ul>
          </template>
          <template v-else-if="s === 'streak'">
            <small>{{ t('profile.wr.slide.streak') }}</small>
            <b class="yr-num">{{ d.streak }}</b>
            <p>{{ t('profile.wr.slide.streakP', d.streak) }}</p>
            <ul class="yr-facts">
              <li><b>{{ d.days }}</b><span>{{ t('profile.wr.slide.days', d.days) }}</span></li>
              <li v-if="d.busy"><b>{{ d.busy.n }}</b><span>{{ t('profile.wr.slide.busy', { date: f.day(d.busy.t) }) }}</span></li>
            </ul>
          </template>
          <template v-else-if="s === 'goals'">
            <small>{{ t('profile.wr.slide.goals') }}</small>
            <div class="yr-medals">
              <div><b>{{ d.nDone }}</b><span>{{ t('profile.wr.slide.done', d.nDone) }}</span></div>
              <div><b>{{ d.achv }}</b><span>{{ t('profile.wr.slide.achv', d.achv) }}</span></div>
            </div>
            <div v-if="d.done.length" class="yr-covers" aria-hidden="true">
              <template v-for="(c, k) in d.done.slice(0, 5)" :key="c.id">
                <img v-if="c.thumb" :src="c.thumb" alt="" :style="{ '--i': k }" />
                <i v-else :style="{ '--i': k }" />
              </template>
            </div>
            <p>
              {{
                d.achv && d.rare
                  ? t('profile.wr.slide.goalsP', {
                      n: d.achv,
                      p: d.pts,
                      name: t(`profile.achv.lv.${d.rare.id}.n`),
                      tier: t(`profile.tier.t${d.rare.tier}`).toLowerCase(),
                    })
                  : t('profile.wr.slide.goalsNone')
              }}
            </p>
          </template>
          <template v-else-if="s === 'persona'">
            <small>{{ t('profile.wr.slide.persona') }}</small>
            <h2 class="yr-big yr-persona">{{ t(`profile.wr.persona.${d.persona}.n`) }}</h2>
            <p>{{ personaText }}</p>
            <p class="yr-foot">{{ t('profile.wr.slide.level', { L: d.level.L, rank: t(`profile.rank.r${d.level.rank}`) }) }}</p>
          </template>
          <template v-else-if="s === 'card'">
            <small>{{ t('profile.wr.slide.card') }}</small>
            <div class="yr-card">
              <div v-if="!cardUrl" class="yr-card-wait" aria-hidden="true" />
              <img v-else :src="cardUrl" :alt="t('profile.wr.slide.cardAlt', { name: mine })" />
            </div>
            <div class="pf-row yr-acts">
              <button class="pf-btn primary" type="button" :disabled="!cardUrl || sharing" @click="share">
                <svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" /></svg>{{ t('profile.wr.slide.share') }}
              </button>
              <button class="pf-btn ghost" type="button" @click="show(0)">{{ t('profile.wr.slide.again') }}</button>
            </div>
          </template>
        </section>

        <button class="yr-nav prev" type="button" :aria-label="t('profile.wr.slide.prev')" @click="nav(-1)" />
        <button v-show="!at('card')" class="yr-nav next" type="button" :aria-label="t('profile.wr.slide.next')" @click="nav(1)" />
      </div>
    </dialog>
  </Teleport>
</template>
