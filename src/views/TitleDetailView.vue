<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import ProgressSpinner from 'primevue/progressspinner'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import { useTitlesStore } from '../stores/titles'
import { useNsfwStore } from '../stores/nsfw'
import { useAddToLibrary } from '../composables/useAddToLibrary'
import { getTvDetails, getSeasonEpisodes, getMovieDetails, tmdbPosterUrl } from '../lib/tmdb'
import { getAnimeDetails, getAnimeEpisodes } from '../lib/anilist'
import type { UnifiedResult } from '../lib/media'
import type { TitleType } from '../types/database'
import SeasonBlock, { type DisplayEpisode } from '../components/SeasonBlock.vue'
import BackButton from '../components/BackButton.vue'

// This view serves two routes: `/titles/:id` (a real library item) and
// `/titles/preview/:type/:externalId` (a search result not yet added). Both render the exact
// same layout; the only visible difference is the "Aggiungi" action instead of drop/delete, and
// watching an episode (or marking a movie watched) before adding silently imports it first.
const props = defineProps<{ id?: string; type?: TitleType; externalId?: string }>()

const titlesStore = useTitlesStore()
const router = useRouter()
const confirm = useConfirm()
const toast = useToast()
const { t } = useI18n({ useScope: 'global' })
const { importingId, handleImport } = useAddToLibrary()

const loading = ref(true)

const justAddedId = ref<string | null>(null)
const previewInfo = ref<{ name: string; overview: string; posterUrl: string | null; year: string | null; adult: boolean } | null>(
  null
)
const previewSeasons = ref<{ seasonNumber: number; episodes: { episodeNumber: number; name: string | null }[] }[]>([])

const effectiveId = computed(() => props.id ?? justAddedId.value)

const title = computed(() =>
  effectiveId.value ? titlesStore.titles.find((t) => t.id === effectiveId.value) : undefined
)
// un titolo +18 si apre solo in modalità +18: fuori (o uscendo mentre è aperto) si torna alla Home
const nsfw = useNsfwStore()
const adultHere = computed(() => !!(title.value?.adult || previewInfo.value?.adult))
watch(
  () => adultHere.value && !nsfw.on,
  (blocked) => {
    if (blocked) router.replace({ name: 'home' })
  },
  { immediate: true }
)
// a mano: un titolo entra o esce dalla libreria +18 (solo per chi ha già confermato l'età)
const canMoveAdult = computed(() => !!title.value && title.value.adult !== undefined && (nsfw.on || nsfw.ok))
async function toggleAdult() {
  const cur = title.value
  if (!cur) return
  const to = !cur.adult
  try {
    await titlesStore.setAdult(cur.id, to)
    toast.add({ severity: 'success', summary: t(to ? 'n18.movedIn' : 'n18.movedOut'), life: 2000 })
  } catch (e) {
    toast.add({ severity: 'error', summary: t('n18.moveError'), detail: e instanceof Error ? e.message : undefined, life: 5000 })
  }
}
const episodes = computed(() => (effectiveId.value ? titlesStore.episodesByTitle[effectiveId.value] ?? [] : []))

const isMovie = computed(() => (effectiveId.value ? title.value?.type === 'movie' : props.type === 'movie'))
const isDropped = computed(() => title.value?.status === 'dropped')
const isMovieWatched = computed(() => title.value?.status === 'completed')

const statusLabel = computed(() => (title.value ? t(`titleDetail.status.${title.value.status}`) : ''))

const hasMultipleEpisodes = computed(() => episodes.value.length > 1)

const typeOptions = computed<{ value: TitleType; label: string }[]>(() => {
  const options = [
    { value: 'movie' as TitleType, label: t('titleDetail.type.movie') },
    { value: 'series' as TitleType, label: t('titleDetail.type.series') },
    { value: 'anime' as TitleType, label: t('titleDetail.type.anime') },
  ]
  return hasMultipleEpisodes.value ? options.filter((o) => o.value !== 'movie') : options
})

const displayName = computed(() => (effectiveId.value ? title.value?.name : previewInfo.value?.name) ?? '')
const displayOverview = computed(
  () => (effectiveId.value ? title.value?.overview : previewInfo.value?.overview) ?? ''
)
const displayPoster = computed(
  () => (effectiveId.value ? title.value?.poster_url : previewInfo.value?.posterUrl) ?? null
)

const seasons = computed<{ seasonNumber: number; episodes: DisplayEpisode[] }[]>(() => {
  if (effectiveId.value) {
    const map = new Map<number, DisplayEpisode[]>()
    for (const ep of episodes.value) {
      if (!map.has(ep.season_number)) map.set(ep.season_number, [])
      map.get(ep.season_number)!.push({
        key: ep.id,
        episodeNumber: ep.episode_number,
        name: ep.name,
        watchCount: ep.watch_count,
      })
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([seasonNumber, eps]) => ({ seasonNumber, episodes: eps }))
  }
  return previewSeasons.value.map((s) => ({
    seasonNumber: s.seasonNumber,
    episodes: s.episodes.map((e) => ({
      key: `preview-${s.seasonNumber}-${e.episodeNumber}`,
      episodeNumber: e.episodeNumber,
      name: e.name,
      watchCount: 0,
    })),
  }))
})

const progress = computed(() => {
  const all = seasons.value.flatMap((s) => s.episodes)
  const total = all.length
  const watched = all.filter((e) => e.watchCount > 0).length
  return { watched, total, percent: total === 0 ? 0 : Math.round((watched / total) * 100) }
})

const externalSource = computed(() => (props.type === 'anime' ? 'anilist' : 'tmdb'))

const previewResult = computed<UnifiedResult | null>(() => {
  if (!previewInfo.value || !props.type || props.externalId === undefined) return null
  return {
    id: Number(props.externalId),
    type: props.type,
    title: previewInfo.value.name,
    overview: previewInfo.value.overview,
    posterUrl: previewInfo.value.posterUrl,
    year: previewInfo.value.year,
    adult: previewInfo.value.adult,
  }
})

async function loadPreview() {
  if (!props.type || !props.externalId) return
  const externalIdNum = Number(props.externalId)

  if (props.type === 'movie') {
    const details = await getMovieDetails(externalIdNum)
    previewInfo.value = {
      name: details.name,
      overview: details.overview,
      posterUrl: tmdbPosterUrl(details.posterPath),
      year: details.year,
      adult: details.adult,
    }
  } else if (props.type === 'series') {
    const details = await getTvDetails(externalIdNum)
    previewInfo.value = {
      name: details.name,
      overview: details.overview,
      posterUrl: tmdbPosterUrl(details.posterPath),
      year: details.year,
      adult: details.adult,
    }
    const seasonsData = []
    for (const season of details.seasons) {
      const eps = await getSeasonEpisodes(externalIdNum, season.seasonNumber)
      seasonsData.push({
        seasonNumber: season.seasonNumber,
        episodes: eps.map((e) => ({ episodeNumber: e.episodeNumber, name: e.name || null })),
      })
    }
    previewSeasons.value = seasonsData
  } else {
    const info = await getAnimeDetails(externalIdNum)
    previewInfo.value = {
      name: info.title,
      overview: info.synopsis,
      posterUrl: info.imageUrl,
      year: info.year ? String(info.year) : null,
      adult: info.adult,
    }
    const eps = await getAnimeEpisodes(externalIdNum)
    previewSeasons.value =
      eps.length > 0 ? [{ seasonNumber: 1, episodes: eps.map((e) => ({ episodeNumber: e.episodeNumber, name: e.name })) }] : []
  }
}

onMounted(async () => {
  if (titlesStore.titles.length === 0) {
    await titlesStore.fetchTitles()
  }

  if (!props.id && props.type && props.externalId) {
    const existing = titlesStore.titles.find(
      (t) =>
        t.type === props.type && t.external_source === externalSource.value && t.external_id === props.externalId
    )
    if (existing) {
      justAddedId.value = existing.id
    } else {
      await loadPreview()
    }
  }

  if (effectiveId.value && !isMovie.value) {
    await titlesStore.fetchEpisodes(effectiveId.value)
  }

  loading.value = false
})

async function ensureAdded(): Promise<string | null> {
  if (effectiveId.value) return effectiveId.value
  if (!previewResult.value) return null
  try {
    const newTitle = await handleImport(previewResult.value)
    justAddedId.value = newTitle.id
    return newTitle.id
  } catch {
    return null
  }
}

async function handleAddToLibrary() {
  await ensureAdded()
}

async function toggleMovieWatched() {
  if (effectiveId.value) {
    await titlesStore.setTitleWatchCount(effectiveId.value, isMovieWatched.value ? 0 : 1)
    return
  }
  const newId = await ensureAdded()
  if (newId) await titlesStore.setTitleWatchCount(newId, 1)
}

async function adjustMovieWatchCount(delta: number) {
  if (!effectiveId.value || !title.value) return
  await titlesStore.setTitleWatchCount(effectiveId.value, (title.value.watch_count ?? 0) + delta)
}

async function handleDropToggle() {
  if (!title.value) return
  if (isDropped.value) {
    await titlesStore.undropTitle(title.value.id)
  } else {
    await titlesStore.dropTitle(title.value.id)
  }
}

async function handleTypeChange(newType: TitleType) {
  if (!title.value || newType === title.value.type) return
  if (newType === 'movie' && hasMultipleEpisodes.value) return
  const current = title.value
  const wasMovie = isMovie.value
  try {
    await titlesStore.updateTitle(current.id, { type: newType })
    if (wasMovie && newType !== 'movie') {
      await titlesStore.fetchEpisodes(current.id)
    }
    toast.add({ severity: 'success', summary: t('titleDetail.typeChanged'), life: 2000 })
  } catch (e) {
    toast.add({
      severity: 'error',
      summary: t('titleDetail.typeChangeError'),
      detail: e instanceof Error ? e.message : t('titleDetail.typeChangeError'),
      life: 5000,
    })
  }
}

function handleDeleteTitle() {
  if (!title.value) return
  const current = title.value
  confirm.require({
    message: t('titleDetail.deleteConfirm.message', { name: current.name }),
    header: t('titleDetail.deleteConfirm.header'),
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('titleDetail.deleteConfirm.accept'),
    rejectLabel: t('titleDetail.deleteConfirm.reject'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      await titlesStore.deleteTitle(current.id)
      router.push({ name: 'home' })
    },
  })
}

async function onSetEpisodeCount(seasonNumber: number, episodeNumber: number, count: number) {
  if (effectiveId.value) {
    const ep = (titlesStore.episodesByTitle[effectiveId.value] ?? []).find(
      (e) => e.season_number === seasonNumber && e.episode_number === episodeNumber
    )
    if (ep) await titlesStore.setEpisodeWatchCount(effectiveId.value, ep.id, count)
    return
  }
  if (count === 0) return
  const newId = await ensureAdded()
  if (!newId) return
  const ep = (titlesStore.episodesByTitle[newId] ?? []).find(
    (e) => e.season_number === seasonNumber && e.episode_number === episodeNumber
  )
  if (ep) await titlesStore.setEpisodeWatchCount(newId, ep.id, count)
}

async function onAddViewToAllEpisodes(seasonNumber: number) {
  if (effectiveId.value) {
    const seasonEpisodes = (titlesStore.episodesByTitle[effectiveId.value] ?? []).filter(
      (e) => e.season_number === seasonNumber
    )
    for (const ep of seasonEpisodes) {
      await titlesStore.setEpisodeWatchCount(effectiveId.value, ep.id, ep.watch_count + 1)
    }
    return
  }
  const newId = await ensureAdded()
  if (!newId) return
  const seasonEpisodes = (titlesStore.episodesByTitle[newId] ?? []).filter((e) => e.season_number === seasonNumber)
  for (const ep of seasonEpisodes) {
    await titlesStore.setEpisodeWatchCount(newId, ep.id, ep.watch_count + 1)
  }
}

async function onClearAllEpisodes(seasonNumber: number) {
  if (!effectiveId.value) return
  const seasonEpisodes = (titlesStore.episodesByTitle[effectiveId.value] ?? []).filter(
    (e) => e.season_number === seasonNumber
  )
  for (const ep of seasonEpisodes) {
    if (ep.watch_count !== 0) await titlesStore.setEpisodeWatchCount(effectiveId.value, ep.id, 0)
  }
}

</script>

<template>
  <div class="detail">
    <BackButton />

    <div v-if="loading" class="loading"><ProgressSpinner style="width: 2.5rem; height: 2.5rem" /></div>
    <p v-else-if="!displayName">{{ t('titleDetail.notFound') }}</p>

    <template v-else>
      <div class="header">
        <img v-if="displayPoster" :src="displayPoster" alt="" class="poster" />
        <div v-else class="poster poster-placeholder"><i class="pi pi-image"></i></div>
        <div class="header-info">
          <h1>{{ displayName }}</h1>
          <div v-if="effectiveId" class="badges-row">
            <Tag :value="statusLabel" class="status-tag" />
            <Select
              :model-value="title?.type"
              :options="typeOptions"
              option-label="label"
              option-value="value"
              class="type-select"
              @update:model-value="handleTypeChange"
            />
            <Button
              v-if="canMoveAdult"
              :label="title?.adult ? t('n18.moveOut') : t('n18.moveIn')"
              :icon="title?.adult ? 'pi pi-eye' : 'pi pi-eye-slash'"
              severity="secondary"
              outlined
              size="small"
              class="adult-move"
              @click="toggleAdult"
            />
          </div>
          <p v-if="displayOverview" class="overview">{{ displayOverview }}</p>
        </div>
      </div>

      <div v-if="!isMovie" class="progress-card">
        <div class="progress-card-top">
          <span class="progress-card-label">
            {{ t('titleDetail.progressCard.label', { watched: progress.watched, total: progress.total }) }}
          </span>
          <span class="progress-card-percent mono">{{ progress.percent }}%</span>
        </div>
        <ProgressBar :value="progress.percent" :show-value="false" class="progress" />
        <div v-if="effectiveId" class="actions-row in-card">
          <Button
            :label="isDropped ? t('titleDetail.actions.resume') : t('titleDetail.actions.drop')"
            :icon="isDropped ? 'pi pi-refresh' : 'pi pi-ban'"
            severity="warn"
            outlined
            size="small"
            @click="handleDropToggle"
          />
          <Button
            :label="t('titleDetail.actions.deleteTitle')"
            icon="pi pi-trash"
            severity="danger"
            outlined
            size="small"
            @click="handleDeleteTitle"
          />
        </div>
      </div>

      <div v-if="isMovie || !effectiveId" class="actions-row">
        <Button
          v-if="isMovie"
          :label="isMovieWatched ? t('titleDetail.actions.markUnwatched') : t('titleDetail.actions.markWatched')"
          :icon="isMovieWatched ? undefined : 'pi pi-check'"
          size="small"
          :outlined="isMovieWatched"
          @click="toggleMovieWatched"
        />
        <div v-if="isMovie && effectiveId && isMovieWatched" class="rewatch-stepper">
          <button
            type="button"
            class="stepper-btn"
            :aria-label="t('titleDetail.actions.decreaseViews')"
            @click="adjustMovieWatchCount(-1)"
          >
            <i class="pi pi-minus"></i>
          </button>
          <span class="rewatch-count">×{{ title?.watch_count ?? 1 }}</span>
          <button
            type="button"
            class="stepper-btn"
            :aria-label="t('titleDetail.actions.increaseViews')"
            @click="adjustMovieWatchCount(1)"
          >
            <i class="pi pi-plus"></i>
          </button>
        </div>
        <template v-if="isMovie && effectiveId">
          <Button
            :label="isDropped ? t('titleDetail.actions.resume') : t('titleDetail.actions.drop')"
            :icon="isDropped ? 'pi pi-refresh' : 'pi pi-ban'"
            severity="warn"
            outlined
            size="small"
            @click="handleDropToggle"
          />
          <Button
            :label="t('titleDetail.actions.deleteTitle')"
            icon="pi pi-trash"
            severity="danger"
            outlined
            size="small"
            @click="handleDeleteTitle"
          />
        </template>
        <button
          v-if="!effectiveId"
          type="button"
          class="add-btn"
          :disabled="importingId !== null"
          @click="handleAddToLibrary"
        >
          <span v-if="importingId !== null" class="spinner"></span>
          <template v-else>
            <svg class="add-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>{{ t('searchResultTile.add') }}</span>
          </template>
        </button>
      </div>

      <template v-if="!isMovie">
        <div class="seasons">
          <SeasonBlock
            v-for="season in seasons"
            :key="season.seasonNumber"
            :season-number="season.seasonNumber"
            :episodes="season.episodes"
            @set-count="(episodeNumber, count) => onSetEpisodeCount(season.seasonNumber, episodeNumber, count)"
            @add-view-to-all="onAddViewToAllEpisodes(season.seasonNumber)"
            @clear-all="onClearAllEpisodes(season.seasonNumber)"
          />
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.detail {
  max-width: 720px;
  margin: 0 auto;
  padding: calc(1.25rem + env(safe-area-inset-top)) 1.25rem 1.25rem;
}

.loading {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.header {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.poster {
  width: 100px;
  height: 150px;
  object-fit: cover;
  border-radius: 8px;
  flex-shrink: 0;
  box-shadow: 0 12px 28px -14px rgba(0, 0, 0, 0.5);
}

.poster-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-chip);
  color: var(--text-muted);
  font-size: 1.75rem;
}

.header-info h1 {
  margin: 0 0 0.4rem;
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--text-primary);
}

.badges-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}

.status-tag {
  display: inline-block;
}

.type-select {
  height: 26px;
  min-width: 0;
  border-radius: 999px;
  background: var(--surface-chip);
  border: 1px solid var(--hairline-border);
}

.type-select :deep(.p-select-label) {
  padding: 0 2rem 0 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
}

.type-select :deep(.p-select-dropdown) {
  width: 1.5rem;
}

.overview {
  font-size: 0.9rem;
  color: var(--text-secondary);
  line-height: 1.6;
  margin: 0 0 0.5rem;
}

.actions-row {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 1.5rem;
}

.actions-row :deep(.p-button) {
  border-radius: 999px;
}

.rewatch-stepper {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.stepper-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--hairline-border);
  border-radius: 999px;
  background: var(--surface-chip);
  color: var(--text-secondary);
  font-size: 0.7rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.stepper-btn:hover {
  background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
  color: var(--p-primary-color);
}

.rewatch-count {
  min-width: 1.8em;
  text-align: center;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.progress-card {
  border: 1px solid var(--hairline-border);
  border-radius: 8px;
  background: var(--surface-chip);
  padding: 18px 20px;
  margin-bottom: 1.5rem;
}

.actions-row.in-card {
  margin-top: 1rem;
  margin-bottom: 0;
}

.progress-card-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}

.progress-card-label {
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.progress-card-percent {
  font-size: 1rem;
  font-weight: 700;
  color: var(--p-primary-color);
}

.progress {
  max-width: none;
  height: 6px;
  margin-bottom: 0;
  border-radius: 999px;
  overflow: hidden;
}

.progress :deep(.p-progressbar-value) {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--p-primary-color) 60%, transparent),
    var(--p-primary-color)
  );
  border-radius: 999px;
}

.seasons {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-bottom: 1.5rem;
}

.add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border: none;
  border-radius: 999px;
  background: var(--accent);
  color: var(--on-accent);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 24px -10px color-mix(in srgb, var(--p-primary-color) 85%, transparent),
    0 0 0 transparent;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.add-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 14px 28px -10px color-mix(in srgb, var(--p-primary-color) 95%, transparent),
    0 0 0 transparent;
}

.add-btn:disabled {
  opacity: 0.65;
  cursor: default;
  transform: none;
}

.add-icon {
  width: 18px;
  height: 18px;
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(20, 15, 36, 0.35);
  border-top-color: var(--on-accent);
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* su computer la pagina prende tutta la larghezza */
@media (min-width: 861px) {
  .detail {
    max-width: none;
    padding-inline: var(--page-x);
  }
  /* serie e anime: scheda e avanzamento a sinistra, stagioni a destra */
  .detail:has(> .seasons) {
    display: grid;
    grid-template-columns: minmax(340px, 440px) minmax(0, 1fr);
    column-gap: 32px;
    align-items: start;
  }
  .detail:has(> .seasons) > * {
    grid-column: 1;
  }
  .detail:has(> .seasons) > :first-child {
    grid-column: 1 / -1;
  }
  .detail > .seasons {
    grid-column: 2;
    grid-row: 2 / span 12;
    margin-top: 0;
  }
}
</style>
