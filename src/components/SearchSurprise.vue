<script setup lang="ts">
// "Non sai cosa guardare?" come "Sorprendimi" in Cardinal: una serie a caso con le copertine che girano
// come una slot machine. In modalità normale anime e serie classiche, in modalità +18 solo serie +18:
// quello che si pesca in una modalità non si vede mai nell'altra.
import { computed, ref, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useTitlesStore } from '../stores/titles'
import { useNsfwStore } from '../stores/nsfw'
import { useAddToLibrary } from '../composables/useAddToLibrary'
import { getLibraryGenres, getSurpriseAnime } from '../lib/anilist'
import { discoverTv } from '../lib/tmdb'
import { fromAniList, fromTmdb, type UnifiedResult } from '../lib/media'
import { MOTION } from '../lib/fx'

const { t, te } = useI18n({ useScope: 'global' })
const router = useRouter()
const titles = useTitlesStore()
const nsfw = useNsfwStore()
const { importingId, handleImport } = useAddToLibrary()

type Pick = { r: UnifiedResult; why: string; adult: boolean }
const pick = ref<Pick | null>(null)
const faces = ref<string[]>([])
const spinning = ref(false)
const track = ref<HTMLElement | null>(null)
// si mostra solo quello pescato nella modalità in cui sei
const shown = computed(() => (pick.value && pick.value.adult === nsfw.on ? pick.value : null))

const src = (r: UnifiedResult) => (r.type === 'anime' ? 'anilist' : 'tmdb')
// su TMDB film e serie hanno id separati: si distinguono
const inLib = (r: UnifiedResult) =>
  titles.titles.find(
    (x) => x.external_source === src(r) && x.external_id === String(r.id) && (src(r) === 'anilist' || (x.type === 'movie') === (r.type === 'movie'))
  )

// generi preferiti, dagli anime della libreria della modalità (si richiedono quando la libreria cambia)
const genreCache = new Map<string, [string, number][]>()
async function favGenres(adult: boolean): Promise<[string, number][]> {
  // aprendo Cerca per prima la libreria non è ancora caricata
  if (!titles.titles.length && !titles.loading) await titles.fetchTitles()
  const lib = (adult ? titles.titles.filter((x) => x.adult) : titles.clean).filter((x) => x.external_id)
  const key = `${adult}:${lib.map((x) => x.id).join(',')}`
  if (genreCache.has(key)) return genreCache.get(key)!
  const num = (s: string) => lib.filter((x) => x.external_source === s).map((x) => Number(x.external_id))
  let top: [string, number][] = []
  if (num('anilist').length || num('jikan').length) {
    try {
      const m = await getLibraryGenres(num('anilist'), num('jikan'))
      m.delete('Hentai') // in +18 ce l'hanno quasi tutti: non dice niente
      top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4)
    } catch {
      return []
    }
  }
  genreCache.set(key, top)
  return top
}
const weighted = (list: [string, number][]) => {
  let r = Math.random() * list.reduce((a, x) => a + x[1], 0)
  for (const x of list) if ((r -= x[1]) <= 0) return x[0]
  return list[0][0]
}
const page = (n: number) => 1 + Math.floor(Math.random() * n)
const genreName = (g: string) => (te(`search.genres.${g}`) ? t(`search.genres.${g}`) : g)

async function draw(adult: boolean): Promise<{ pool: UnifiedResult[]; why: string }> {
  const fresh = (list: UnifiedResult[]) => list.filter((r) => r.posterUrl && !inLib(r) && !!r.adult === adult)
  // modalità normale: metà delle volte una serie classica da TMDB
  if (!adult && Math.random() < 0.5) {
    try {
      const pool = fresh((await discoverTv(page(5))).map(fromTmdb))
      if (pool.length) return { pool, why: t('search.surprise.whyPopular') }
    } catch {
      // si passa agli anime
    }
  }
  const top = await favGenres(adult)
  for (let tries = 0; tries < 3; tries++) {
    const g = top.length ? weighted(top) : null
    const pool = fresh((await getSurpriseAnime(adult, g, page(3))).map(fromAniList))
    if (pool.length) return { pool, why: g ? t('search.surprise.whyGenre', { g: genreName(g) }) : t('search.surprise.whyAnime') }
  }
  return { pool: [], why: '' }
}

async function spin() {
  if (spinning.value) return
  spinning.value = true
  const mode = nsfw.on
  // mentre arriva la risposta gira quella che c'era (o il punto di domanda)
  faces.value = shown.value?.r.posterUrl ? [shown.value.r.posterUrl] : []
  let res: { pool: UnifiedResult[]; why: string } = { pool: [], why: '' }
  try {
    res = await draw(mode)
  } catch {
    // sotto
  }
  if (nsfw.on !== mode) {
    spinning.value = false
    return
  }
  if (!res.pool.length) {
    spinning.value = false
    failed.value = true
    return
  }
  failed.value = false
  const chosen = res.pool[Math.floor(Math.random() * res.pool.length)]
  const others = res.pool.filter((r) => r !== chosen).sort(() => Math.random() - 0.5).slice(0, 13)
  faces.value = [...others, chosen].map((r) => r.posterUrl!)
  const land = () => {
    spinning.value = false
    if (nsfw.on !== mode) return
    pick.value = { r: chosen, why: res.why, adult: mode }
    faces.value = [chosen.posterUrl!]
  }
  await nextTick()
  const el = track.value
  const first = el?.firstElementChild as HTMLElement | null
  if (!MOTION || !el || !first) return land()
  const h = first.getBoundingClientRect().height
  const a = el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-(faces.value.length - 1) * h}px)` }], {
    duration: 1900,
    easing: 'cubic-bezier(.12, .7, .2, 1)',
    fill: 'forwards',
  })
  a.finished.then(() => {
    navigator.vibrate?.(20)
    a.cancel()
    land()
  }, land)
}

const failed = ref(false)
// cambiando modalità sparisce tutto: niente tracce dell'altra
watch(
  () => nsfw.on,
  () => {
    faces.value = []
    failed.value = false
  }
)

function open() {
  const r = shown.value?.r
  if (!r) return
  const mine = inLib(r)
  if (mine) router.push({ name: 'title-detail', params: { id: mine.id } })
  else router.push({ name: 'title-preview', params: { type: r.type, externalId: String(r.id) } })
}
async function add() {
  const r = shown.value?.r
  if (!r) return
  try {
    await handleImport(r)
  } catch {
    // l'avviso lo dà già useAddToLibrary
  }
}
const meta = computed(() => {
  const r = shown.value?.r
  if (!r) return ''
  return [r.year, t(`search.surprise.kind.${r.type}`)].filter(Boolean).join(', ')
})
</script>

<template>
  <section class="sz-sec glass" :aria-label="t('search.surprise.title')">
    <div class="sz-reel" aria-hidden="true">
      <div ref="track" class="sz-track" :class="{ spin: spinning && faces.length <= 1 }">
        <span v-for="(f, i) in faces" :key="i + f" class="sz-cv"><img :src="f" alt="" decoding="async" /></span>
        <span v-if="!faces.length" class="sz-cv sz-q">?</span>
      </div>
    </div>
    <div class="sz-t" aria-live="polite">
      <template v-if="shown">
        <small>{{ shown.why }}</small>
        <b>{{ shown.r.title }}</b>
        <span class="sz-m">{{ meta }}</span>
        <div class="sz-row">
          <button type="button" class="pf-btn primary" @click="open">{{ t('search.surprise.open') }}</button>
          <span v-if="inLib(shown.r)" class="sz-m">{{ t('search.surprise.inLib') }}</span>
          <button v-else type="button" class="pf-btn" :disabled="importingId !== null" @click="add">
            <i class="pi pi-plus"></i>{{ t('searchResultTile.add') }}
          </button>
          <button type="button" class="pf-btn ghost" :disabled="spinning" @click="spin">{{ t('search.surprise.again') }}</button>
        </div>
      </template>
      <template v-else>
        <b>{{ t('search.surprise.title') }}</b>
        <span class="sz-m">{{ failed ? t('search.surprise.error') : nsfw.on ? t('search.surprise.lead18') : t('search.surprise.lead') }}</span>
        <div class="sz-row">
          <button type="button" class="pf-btn primary" :disabled="spinning" @click="spin">{{ t('search.surprise.go') }}</button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.sz-sec { display: flex; align-items: center; gap: 18px; padding: 14px 18px; margin-bottom: 1.25rem; border-radius: 6px; }
.sz-reel { flex: none; width: 84px; height: 126px; overflow: hidden; border-radius: 4px; box-shadow: 0 0 0 1px var(--edge), 0 0 22px var(--glow); background: var(--deep); }
.sz-track { display: grid; }
.sz-cv { display: block; width: 84px; height: 126px; }
.sz-cv img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sz-q { display: grid; place-items: center; font: 500 2.4rem var(--f-mono, monospace); color: var(--accent);
  background: repeating-linear-gradient(to bottom, color-mix(in srgb, var(--accent) 8%, transparent) 0 2px, transparent 2px 5px); }
.sz-track.spin { animation: sz-shake 0.18s linear infinite; }
@keyframes sz-shake { 50% { transform: translateY(-6px); } }
.sz-t { min-width: 0; display: grid; gap: 4px; }
.sz-t small { color: var(--accent); font-size: 0.78rem; }
.sz-t b { font-size: 1.15rem; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.sz-m { color: var(--dim); font-size: 0.88rem; }
.sz-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.sz-row .pf-btn { min-height: 38px; padding: 0 14px; }
@media (prefers-reduced-motion: reduce) { .sz-track.spin { animation: none; } }
</style>
