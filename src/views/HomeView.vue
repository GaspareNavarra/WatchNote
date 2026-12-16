<script setup lang="ts">
import { computed, onActivated, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import ProgressSpinner from 'primevue/progressspinner'
import Message from 'primevue/message'
import Avatar from 'primevue/avatar'
import { useTitlesStore } from '../stores/titles'
import { useProfileStore } from '../stores/profile'
import type { TitleStatus, TitleType } from '../types/database'
import type { Categoria, Stato, Titolo } from '../lib/titoliUi'
import { statoColor } from '../lib/titoliUi'
import HomeTitleCard from '../components/HomeTitleCard.vue'
import BrandMark from '../components/BrandMark.vue'
import NsfwExit from '../components/nsfw/NsfwExit.vue'
import { NSFW_RED, useNsfwStore } from '../stores/nsfw'
import { useThemeStore } from '../stores/theme'

defineOptions({ name: 'HomeView' })

const router = useRouter()
const titlesStore = useTitlesStore()
const profileStore = useProfileStore()
const nsfw = useNsfwStore()
const theme = useThemeStore()
// il logo della testata del telefono (su computer c'è quello in alto): tocco breve = disturbo, pressione lunga = modalità +18
const PHONE = matchMedia('(max-width: 860px)')
const logo = {
  enabled: () => PHONE.matches,
  color: () => (nsfw.on ? theme.accent : NSFW_RED),
  fire: () => nsfw.request(),
}
const { t } = useI18n({ useScope: 'global' })

const avatarLoadError = ref(false)
const avatarUrl = computed(() => (avatarLoadError.value ? null : profileStore.profile?.avatar_url ?? null))

function goToProfile() {
  router.push({ name: 'profile' })
}

function toCategoria(type: TitleType): Categoria {
  if (type === 'movie') return 'film'
  if (type === 'series') return 'serie'
  return 'anime'
}

function toStato(status: TitleStatus): Stato {
  if (status === 'completed') return 'visto'
  if (status === 'watching') return 'in_corso'
  if (status === 'dropped') return 'abbandonato'
  return 'da_vedere'
}

const titoli = computed<Titolo[]>(() =>
  // in modalità normale niente titoli +18; in modalità +18 solo loro (o tutto, con "Unisci le librerie")
  titlesStore.shown.map((t) => {
    const categoria = toCategoria(t.type)
    const isMovie = categoria === 'film'
    const prog = titlesStore.progress(t.id)
    return {
      id: t.id,
      titolo: t.name,
      categoria,
      stato: toStato(t.status),
      episodiVisti: isMovie ? (t.status === 'completed' ? 1 : 0) : prog.watched,
      episodiTotali: isMovie ? 1 : prog.total,
      copertina: t.poster_url ?? undefined,
    }
  })
)

// onActivated also fires on the initial mount for KeepAlive'd components (this view is
// kept alive in App.vue), so this alone covers both the first visit and every return trip.
onActivated(() => {
  titlesStore.fetchTitles()
  titlesStore.fetchAllEpisodes()
  if (!profileStore.profile) profileStore.fetchProfile()
})

const query = ref('')
const categoriaAttiva = ref<'tutti' | Categoria>('tutti')
const statoAttivo = ref<'tutti' | Stato>('tutti')

const categorieOptions = computed<{ value: 'tutti' | Categoria; label: string; icon: string }[]>(() => [
  { value: 'tutti', label: t('home.categories.tutti'), icon: 'pi pi-th-large' },
  { value: 'film', label: t('home.categories.film'), icon: 'pi pi-video' },
  { value: 'serie', label: t('home.categories.serie'), icon: 'pi pi-desktop' },
  { value: 'anime', label: t('home.categories.anime'), icon: 'pi pi-star' },
])

const statoOptions = computed<{ value: 'tutti' | Stato; label: string; dot: string }[]>(() => [
  { value: 'tutti', label: t('home.status.tutti'), dot: 'transparent' },
  { value: 'in_corso', label: t('home.status.in_corso'), dot: statoColor.in_corso },
  { value: 'da_vedere', label: t('home.status.da_vedere'), dot: statoColor.da_vedere },
  { value: 'visto', label: t('home.status.visto'), dot: statoColor.visto },
  { value: 'abbandonato', label: t('home.status.abbandonato'), dot: statoColor.abbandonato },
])

// Ordine di priorità delle sezioni quando sono visibili tutti gli stati.
const statoOrder: Stato[] = ['in_corso', 'da_vedere', 'visto', 'abbandonato']

const stats = computed(() => ({
  visto: titoli.value.filter((t) => t.stato === 'visto').length,
  in_corso: titoli.value.filter((t) => t.stato === 'in_corso').length,
  da_vedere: titoli.value.filter((t) => t.stato === 'da_vedere').length,
  abbandonato: titoli.value.filter((t) => t.stato === 'abbandonato').length,
}))

const titoliFiltrati = computed(() => {
  const q = query.value.trim().toLowerCase()
  return titoli.value.filter((t) => {
    if (categoriaAttiva.value !== 'tutti' && t.categoria !== categoriaAttiva.value) return false
    if (statoAttivo.value !== 'tutti' && t.stato !== statoAttivo.value) return false
    if (q && !t.titolo.toLowerCase().includes(q)) return false
    return true
  })
})

const sezioni = computed(() =>
  statoOrder
    .map((stato) => ({
      stato,
      label: t(`home.status.${stato}`),
      items: titoliFiltrati.value.filter((it) => it.stato === stato),
    }))
    .filter((sezione) => sezione.items.length > 0)
)

function apriDettaglio(t: Titolo) {
  router.push({ name: 'title-detail', params: { id: t.id } })
}
</script>

<template>
  <div class="home-screen">
    <header class="home-header">
      <div v-nsfw-logo="logo" class="brand" data-nsfw-logo>
        <BrandMark />
        <div class="header-text">
          <h1 class="wave-word">WatchNote</h1>
          <p>{{ t('home.titleCount', { count: titoli.length }) }}</p>
        </div>
      </div>
      <NsfwExit v-if="nsfw.on" class="home-n18" />
      <button type="button" class="profile-avatar-btn" @click="goToProfile">
        <span v-if="profileStore.profile?.nickname" class="profile-nickname">{{ profileStore.profile.nickname }}</span>
        <Avatar
          :image="avatarUrl ?? undefined"
          :icon="!avatarUrl ? 'pi pi-user' : undefined"
          shape="circle"
          @error="avatarLoadError = true"
        />
      </button>
    </header>

    <div class="home-content">
      <IconField class="search-field">
        <InputIcon class="pi pi-search" />
        <InputText v-model="query" :placeholder="t('home.searchPlaceholder')" class="search-input" />
      </IconField>

      <div class="stats-grid">
        <div class="stat-cell">
          <span class="stat-value mono" :style="{ color: statoColor.visto }">{{ stats.visto }}</span>
          <span class="stat-label">{{ t('home.stats.visto') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-value mono" :style="{ color: statoColor.in_corso }">{{ stats.in_corso }}</span>
          <span class="stat-label">{{ t('home.stats.in_corso') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-value mono" :style="{ color: statoColor.da_vedere }">{{ stats.da_vedere }}</span>
          <span class="stat-label">{{ t('home.stats.da_vedere') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-value mono" :style="{ color: statoColor.abbandonato }">{{ stats.abbandonato }}</span>
          <span class="stat-label">{{ t('home.stats.abbandonato') }}</span>
        </div>
      </div>

      <div class="category-row">
        <button
          v-for="opt in categorieOptions"
          :key="opt.value"
          type="button"
          class="category-btn"
          :class="{ active: categoriaAttiva === opt.value }"
          @click="categoriaAttiva = opt.value"
        >
          <i :class="opt.icon"></i>
          <span>{{ opt.label }}</span>
        </button>
      </div>

      <div class="status-row">
        <button
          v-for="opt in statoOptions"
          :key="opt.value"
          type="button"
          class="status-chip"
          :class="{ active: statoAttivo === opt.value }"
          @click="statoAttivo = opt.value"
        >
          <span v-if="opt.value !== 'tutti'" class="dot" :style="{ background: opt.dot }"></span>
          <span>{{ opt.label }}</span>
        </button>
      </div>

      <div v-if="titlesStore.loading && titoli.length === 0" class="empty-state">
        <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
      </div>
      <Message v-else-if="titlesStore.error" severity="error" :closable="false">{{ titlesStore.error }}</Message>
      <div v-else-if="titoliFiltrati.length === 0" class="empty-state">
        <i class="pi pi-inbox"></i>
        <p>{{ t('home.empty') }}</p>
      </div>

      <div v-else-if="statoAttivo === 'tutti'" class="sections">
        <div v-for="sezione in sezioni" :key="sezione.stato" class="section">
          <div class="section-heading" :style="{ '--sc': statoColor[sezione.stato] }">
            <h2 class="section-title">{{ sezione.label }}</h2>
            <span class="section-count mono">{{ sezione.items.length }}</span>
          </div>
          <div class="cards-grid">
            <HomeTitleCard v-for="t in sezione.items" :key="t.id" :t="t" @click="apriDettaglio(t)" />
          </div>
        </div>
      </div>

      <div v-else class="cards-grid">
        <HomeTitleCard v-for="t in titoliFiltrati" :key="t.id" :t="t" @click="apriDettaglio(t)" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-screen {
  --bg-primary-text: var(--ink);
  --bg-muted-text: var(--dim);
  --bg-accent: var(--accent);
  --bg-border: var(--edge-soft);
  --bg-chip: rgba(231, 229, 247, .04);
  --bg-card: var(--deep);

  position: relative;
  min-height: calc(100dvh - var(--top-h));
  color: var(--ink);
}

/* testata come quella di Cardinal sul telefono: piena, marchio del colore di sistema */
.home-header {
  position: sticky;
  top: var(--top-h);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: calc(env(safe-area-inset-top) + min(env(safe-area-inset-top), 12px) + 12px) 1.1rem 12px;
  background: var(--void);
  border-bottom: 1px solid var(--edge-soft);
}

.home-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--accent) 5%, transparent));
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.header-text h1 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--ink);
  text-shadow: 0 0 18px var(--glow);
  line-height: 1.1;
}

.header-text p {
  margin: 0.15rem 0 0;
  font-size: 0.78rem;
  color: var(--dim);
}

.home-n18 {
  margin-left: auto;
}
.home-n18 + .profile-avatar-btn {
  margin-left: 0;
}

.profile-avatar-btn {
  flex-shrink: 0;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border: none;
  background: none;
  padding: 0;
  cursor: pointer;
  max-width: 45%;
  color: var(--ink);
}

.profile-nickname {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  font-weight: 500;
}

.profile-avatar-btn :deep(.p-avatar) {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  background: color-mix(in srgb, var(--accent) 22%, rgba(10, 11, 26, .6));
  color: var(--ink);
  border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent);
  box-shadow: 0 0 14px color-mix(in srgb, var(--accent) 25%, transparent);
  line-height: 0;
}

/* su computer marchio, nome e foto profilo sono già nella testata in alto */
@media (min-width: 861px) {
  .brand :deep(.brand-mark),
  .header-text h1,
  .home-n18,
  .profile-avatar-btn {
    display: none;
  }
  .home-header {
    background: color-mix(in srgb, var(--void) 88%, transparent);
    -webkit-backdrop-filter: blur(var(--blur));
    backdrop-filter: blur(var(--blur));
  }
  .home-header {
    border-bottom: 0;
    padding-inline: var(--page-x);
  }
  .home-header::before {
    display: none;
  }
}

.home-content {
  max-width: 480px;
  margin: 0 auto;
  padding: 1rem 1.1rem 6rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.search-field {
  width: 100%;
}

.search-input {
  width: 100%;
  height: 44px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.8rem 0.25rem 0.7rem;
  border-radius: 6px;
  background: var(--panel);
  -webkit-backdrop-filter: blur(var(--blur)) saturate(140%);
  backdrop-filter: blur(var(--blur)) saturate(140%);
  border: 1px solid var(--edge);
}

.stat-value {
  font-size: 1.4rem;
  font-weight: 500;
  line-height: 1;
  text-shadow: 0 0 14px currentColor;
}

.stat-label {
  font-size: 0.7rem;
  color: var(--dim);
  text-align: center;
}

.category-row {
  display: flex;
  gap: 0.5rem;
}

.category-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.6rem 0.25rem;
  border-radius: 4px;
  border: 1px solid var(--edge);
  background: rgba(231, 229, 247, .04);
  color: var(--dim);
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s, transform .1s;
}

.category-btn:hover {
  color: var(--ink);
  border-color: var(--accent);
}

.category-btn:active {
  transform: scale(.97);
}

.category-btn i {
  font-size: 1rem;
}

.category-btn.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
  box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 35%, transparent);
}

.status-row {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding: 2px 2px 4px;
  margin: 0 -2px;
}

.status-chip {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--edge-soft);
  background: rgba(231, 229, 247, .03);
  color: var(--dim);
  font-size: 0.78rem;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 0.15s, color 0.15s, border-color .15s;
}

.status-chip .dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
  box-shadow: 0 0 8px currentColor;
}

.status-chip.active {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  color: var(--ink);
  font-weight: 600;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  padding: 3rem 0;
  color: var(--dim);
}

.empty-state i {
  font-size: 2rem;
  color: color-mix(in srgb, var(--accent) 60%, transparent);
}

.sections {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* titolo della sezione con il segno dello stato, come le mensole di Cardinal */
.section-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--sc) 35%, transparent);
  box-shadow: 0 8px 14px -12px var(--sc);
}

.section-heading::before {
  content: '';
  width: 3px;
  height: 16px;
  border-radius: 2px;
  background: var(--sc);
  box-shadow: 0 0 10px var(--sc);
}

.section-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
}

.section-count {
  margin-left: auto;
  font-size: 0.8rem;
  color: var(--sc);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.85rem;
}

@media (min-width: 600px) {
  .cards-grid {
    grid-template-columns: repeat(3, 1fr);
  }
  .home-content {
    max-width: 720px;
  }
}

/* su computer tutta la larghezza: numeri e categorie affiancati, le altre righe da un lato all'altro */
@media (min-width: 861px) {
  .home-content {
    max-width: none;
    padding-inline: var(--page-x);
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.1rem 1.5rem;
  }
  .home-content > * {
    grid-column: 1 / -1;
  }
  .home-content > .stats-grid {
    grid-column: 1;
  }
  .home-content > .category-row {
    grid-column: 2;
  }
  .cards-grid {
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  }
}
</style>
