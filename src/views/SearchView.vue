<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import ProgressSpinner from 'primevue/progressspinner'
import Message from 'primevue/message'
import { searchMovies, searchTv, getTrendingAll } from '../lib/tmdb'
import { searchAnime, getTopAnime } from '../lib/anilist'
import { fromTmdb, fromAniList, dedupeAnimeAndSeries, type UnifiedResult } from '../lib/media'
import SearchResultTile from '../components/SearchResultTile.vue'
import SearchSurprise from '../components/SearchSurprise.vue'
import { useNsfwStore } from '../stores/nsfw'

defineOptions({ name: 'SearchView' })

const { t } = useI18n({ useScope: 'global' })
const query = ref('')
const recommended = ref<UnifiedResult[]>([])
const results = ref<UnifiedResult[]>([])
const mode = ref<'recommended' | 'results'>('recommended')
const loading = ref(false)
const error = ref('')
const warning = ref('')
const recLoading = ref(false)
const recError = ref('')
const recWarning = ref('')
// quello che si vede: i suggeriti o i risultati
const busy = computed(() => (mode.value === 'recommended' ? recLoading.value : loading.value))
const shownError = computed(() => (mode.value === 'recommended' ? recError.value : error.value))
const shownWarning = computed(() => (mode.value === 'recommended' ? recWarning.value : warning.value))

let debounceTimer: ReturnType<typeof setTimeout> | undefined

// Modalità +18: in quella normale niente titoli per adulti; in quella +18 solo titoli per adulti
// (anche gli altri se hai unito le librerie) e i suggeriti sono anime per adulti. Cambiando modalità
// la pagina resta dov'è e si ricarica: la stessa ricerca, con i risultati dell'altra modalità.
const nsfw = useNsfwStore()
let seqRec = 0
let seqRes = 0
const safe = (items: UnifiedResult[], adult: boolean) =>
  adult ? (nsfw.merge ? items : items.filter((i) => i.adult)) : items.filter((i) => !i.adult)

// Anime results are shown first, then movies/series; each group sorted alphabetically.
const TYPE_PRIORITY: Record<UnifiedResult['type'], number> = { anime: 0, movie: 1, series: 1 }

function sortWithAnimeFirst(items: UnifiedResult[]): UnifiedResult[] {
  return [...items].sort((a, b) => {
    const priorityDiff = TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type]
    if (priorityDiff !== 0) return priorityDiff
    return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' })
  })
}

async function loadRecommended() {
  const my = ++seqRec
  const adult = nsfw.on
  recommended.value = []
  recLoading.value = true
  recError.value = ''
  recWarning.value = ''
  const [trending, topAnime] = await Promise.allSettled([
    adult ? Promise.resolve([]) : getTrendingAll(),
    getTopAnime(adult),
  ])
  if (my !== seqRec) return
  const items: UnifiedResult[] = []
  if (trending.status === 'fulfilled') items.push(...trending.value.map(fromTmdb))
  if (topAnime.status === 'fulfilled') items.push(...topAnime.value.map(fromAniList))
  if (trending.status === 'rejected' && topAnime.status === 'rejected') {
    recError.value = t('search.recommendedError')
  } else if (trending.status === 'rejected' && !adult) {
    recWarning.value = t('search.tmdbUnavailable')
  } else if (topAnime.status === 'rejected') {
    recWarning.value = t('search.animeUnavailable')
  }
  recommended.value = sortWithAnimeFirst(dedupeAnimeAndSeries(safe(items, adult)))
  recLoading.value = false
}

async function runSearch(q: string) {
  const my = ++seqRes
  const adult = nsfw.on
  results.value = []
  loading.value = true
  error.value = ''
  warning.value = ''
  const [movies, tv, anime] = await Promise.allSettled([searchMovies(q, adult), searchTv(q, adult), searchAnime(q, adult)])
  if (my !== seqRes) return
  const items: UnifiedResult[] = []
  if (movies.status === 'fulfilled') items.push(...movies.value.map(fromTmdb))
  if (tv.status === 'fulfilled') items.push(...tv.value.map(fromTmdb))
  if (anime.status === 'fulfilled') items.push(...anime.value.map(fromAniList))
  const tmdbFailed = movies.status === 'rejected' && tv.status === 'rejected'
  const animeFailed = anime.status === 'rejected'
  if (tmdbFailed && animeFailed) {
    error.value = t('search.searchError')
  } else if (tmdbFailed) {
    warning.value = t('search.tmdbUnavailable')
  } else if (animeFailed) {
    warning.value = t('search.animeUnavailable')
  }
  results.value = sortWithAnimeFirst(dedupeAnimeAndSeries(safe(items, adult)))
  loading.value = false
}

watch(query, (q) => {
  clearTimeout(debounceTimer)
  const trimmed = q.trim()
  if (!trimmed) {
    mode.value = 'recommended'
    return
  }
  mode.value = 'results'
  debounceTimer = setTimeout(() => runSearch(trimmed), 400)
})

onMounted(loadRecommended)
watch(
  () => [nsfw.on, nsfw.merge],
  () => {
    clearTimeout(debounceTimer)
    loadRecommended()
    const q = query.value.trim()
    if (q) runSearch(q)
    else results.value = []
  }
)
onBeforeUnmount(() => clearTimeout(debounceTimer))
</script>

<template>
  <div class="search-view">
    <IconField class="search-field">
      <InputIcon class="pi pi-search" />
      <InputText v-model="query" :placeholder="nsfw.on ? t('search.placeholder18') : t('search.placeholder')" class="search-input" />
    </IconField>

    <SearchSurprise v-if="mode === 'recommended'" />

    <div class="heading">
      <h2>{{ mode === 'recommended' ? t('search.recommendedHeading') : t('search.resultsHeading', { query }) }}</h2>
      <p v-if="mode === 'results'" class="subtext">{{ t('search.resultsSubtext') }}</p>
    </div>

    <div v-if="busy" class="empty">
      <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
    </div>
    <Message v-else-if="shownError" severity="error" :closable="false">{{ shownError }}</Message>
    <template v-else>
      <Message v-if="shownWarning" severity="warn" :closable="false" class="partial-warning">{{ shownWarning }}</Message>
      <p v-if="(mode === 'recommended' ? recommended : results).length === 0" class="empty-text">
        {{ mode === 'recommended' ? t('search.emptyRecommended') : t('search.emptyResults') }}
      </p>
      <ul v-else class="results-list">
        <li v-for="item in mode === 'recommended' ? recommended : results" :key="`${item.type}-${item.id}`">
          <SearchResultTile :result="item" />
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.search-view {
  max-width: 720px;
  margin: 0 auto;
  padding: calc(1.25rem + var(--safe-top)) 1.25rem 1.25rem;
}

.search-field {
  width: 100%;
  margin-bottom: 1.25rem;
}

.search-field :deep(.p-inputicon) {
  color: var(--text-muted);
}

.search-input {
  width: 100%;
}

.search-field :deep(.p-inputtext) {
  width: 100%;
  height: 48px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--surface-chip) 88%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 22%, transparent);
  color: var(--text-primary);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.search-field :deep(.p-inputtext:focus) {
  border-color: color-mix(in srgb, var(--p-primary-color) 85%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary-color) 18%, transparent);
}

.heading {
  margin-bottom: 1rem;
}

.heading h2 {
  margin: 0;
}

.subtext {
  color: var(--p-text-muted-color);
  font-size: 0.85rem;
  margin: 0.2rem 0 0;
}

.empty {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.empty-text {
  color: var(--p-text-muted-color);
  text-align: center;
  padding: 2rem 0;
}

.partial-warning {
  margin-bottom: 0.75rem;
}

.results-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* su computer la pagina prende tutta la larghezza */
@media (min-width: 861px) {
  .search-view {
    max-width: none;
    padding-inline: var(--page-x);
  }
  .results-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(460px, 1fr));
  }
}
</style>
