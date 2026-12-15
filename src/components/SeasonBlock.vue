<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Popover from 'primevue/popover'
import Dialog from 'primevue/dialog'
import Checkbox from 'primevue/checkbox'
import { useWatchPreferencesStore } from '../stores/watchPreferences'

export type DisplayEpisode = {
  key: string
  episodeNumber: number
  name: string | null
  watchCount: number
}

const props = defineProps<{ seasonNumber: number; episodes: DisplayEpisode[] }>()

const emit = defineEmits<{
  setCount: [episodeNumber: number, count: number]
  addViewToAll: []
  clearAll: []
}>()

const { t } = useI18n({ useScope: 'global' })
const watchPreferences = useWatchPreferencesStore()

const sorted = computed(() => [...props.episodes].sort((a, b) => a.episodeNumber - b.episodeNumber))
const watchedCount = computed(() => props.episodes.filter((e) => e.watchCount > 0).length)

const popoverRef = ref<InstanceType<typeof Popover>>()
const activeEpisode = ref<DisplayEpisode | null>(null)

const markAllDialogVisible = ref(false)
const dontAskAgain = ref(false)

const pulsingKeys = reactive(new Set<string>())
const popTexts = reactive<Record<string, { id: number }[]>>({})
const prevCounts = new Map<string, number>()
let popId = 0

function triggerViewPop(key: string) {
  pulsingKeys.add(key)
  setTimeout(() => pulsingKeys.delete(key), 400)

  const id = ++popId
  if (!popTexts[key]) popTexts[key] = []
  popTexts[key].push({ id })
  setTimeout(() => {
    popTexts[key] = (popTexts[key] ?? []).filter((p) => p.id !== id)
  }, 700)
}

watch(
  () => props.episodes.map((e) => ({ key: e.key, watchCount: e.watchCount })),
  (list) => {
    for (const e of list) {
      const prev = prevCounts.get(e.key)
      if (prev !== undefined && e.watchCount > prev) {
        triggerViewPop(e.key)
      }
      prevCounts.set(e.key, e.watchCount)
    }
  },
  { immediate: true },
)

function badgeAriaLabel(episode: DisplayEpisode) {
  return episode.watchCount > 0 ? t('seasonBlock.episodeOptions') : t('seasonBlock.markWatched')
}

function onBadgeClick(event: Event, episode: DisplayEpisode) {
  if (episode.watchCount === 0) {
    emit('setCount', episode.episodeNumber, 1)
    return
  }
  activeEpisode.value = episode
  popoverRef.value?.toggle(event)
}

function onAddView() {
  if (activeEpisode.value) emit('setCount', activeEpisode.value.episodeNumber, activeEpisode.value.watchCount + 1)
  popoverRef.value?.hide()
}

function onRemoveOneView() {
  if (activeEpisode.value) {
    emit('setCount', activeEpisode.value.episodeNumber, Math.max(0, activeEpisode.value.watchCount - 1))
  }
  popoverRef.value?.hide()
}

function onRemoveWatched() {
  if (activeEpisode.value) emit('setCount', activeEpisode.value.episodeNumber, 0)
  popoverRef.value?.hide()
}

function onMarkAllClick() {
  if (!watchPreferences.confirmMarkAllViews) {
    emit('addViewToAll')
    return
  }
  dontAskAgain.value = false
  markAllDialogVisible.value = true
}

function confirmMarkAll() {
  if (dontAskAgain.value) watchPreferences.setConfirmMarkAllViews(false)
  markAllDialogVisible.value = false
  emit('addViewToAll')
}

function onClearClick() {
  emit('clearAll')
}
</script>

<template>
  <div class="season">
    <div class="season-header">
      <h3>{{ t('seasonBlock.title', { number: seasonNumber }) }}</h3>
      <div class="season-actions">
        <span class="count mono">{{ watchedCount }}/{{ episodes.length }}</span>
        <Button :label="t('seasonBlock.markAll')" link size="small" @click="onMarkAllClick" />
        <Button :label="t('seasonBlock.clear')" link size="small" @click="onClearClick" />
      </div>
    </div>
    <ul class="episode-list">
      <li v-for="episode in sorted" :key="episode.key" class="episode-row">
        <span class="episode-name">{{ t('seasonBlock.episode', { number: episode.episodeNumber }) }}<template v-if="episode.name"> — {{ episode.name }}</template></span>
        <button
          type="button"
          class="watch-badge"
          :class="{ watched: episode.watchCount > 0, multi: episode.watchCount > 1, pulse: pulsingKeys.has(episode.key) }"
          :aria-label="badgeAriaLabel(episode)"
          @click="onBadgeClick($event, episode)"
        >
          <i v-if="episode.watchCount === 1" class="pi pi-check"></i>
          <span v-else-if="episode.watchCount > 1">×{{ episode.watchCount }}</span>
          <span v-for="pop in popTexts[episode.key]" :key="pop.id" class="pop-text">+1</span>
        </button>
      </li>
    </ul>

    <Popover ref="popoverRef">
      <div class="watch-popover">
        <button type="button" class="popover-action" @click="onAddView">
          <i class="pi pi-plus"></i>
          <span>{{ t('seasonBlock.addView') }}</span>
        </button>
        <button
          v-if="activeEpisode && activeEpisode.watchCount > 1"
          type="button"
          class="popover-action"
          @click="onRemoveOneView"
        >
          <i class="pi pi-minus"></i>
          <span>{{ t('seasonBlock.removeOneView') }}</span>
        </button>
        <button type="button" class="popover-action popover-action-danger" @click="onRemoveWatched">
          <i class="pi pi-times"></i>
          <span>{{ t('seasonBlock.removeWatched') }}</span>
        </button>
      </div>
    </Popover>

    <Dialog
      v-model:visible="markAllDialogVisible"
      modal
      :header="t('seasonBlock.markAllConfirm.header')"
      class="mark-all-dialog"
      :style="{ width: '22rem', maxWidth: '92vw' }"
    >
      <p class="confirm-message">{{ t('seasonBlock.markAllConfirm.message') }}</p>
      <label class="dont-ask-row">
        <Checkbox v-model="dontAskAgain" binary />
        <span>{{ t('seasonBlock.markAllConfirm.dontAskAgain') }}</span>
      </label>
      <template #footer>
        <Button :label="t('seasonBlock.markAllConfirm.reject')" text severity="secondary" @click="markAllDialogVisible = false" />
        <Button :label="t('seasonBlock.markAllConfirm.accept')" @click="confirmMarkAll" />
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.season {
  border: 1px solid var(--hairline-border);
  border-radius: 8px;
  padding: 1rem 0.9rem;
  background: var(--surface-card);
}

.season-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.season h3 {
  margin: 0;
  font-size: 1rem;
  color: var(--text-primary);
}

.season-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.8rem;
}

.count {
  color: var(--text-muted);
}

.episode-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.episode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.6rem 0;
  border-bottom: 1px solid var(--hairline-border);
}

.episode-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.episode-row:first-child {
  padding-top: 0;
}

.episode-name {
  font-size: 0.9rem;
  color: var(--text-primary);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.watch-badge {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 26px;
  height: 26px;
  padding: 0 0.1rem;
  border: 1px solid var(--hairline-border);
  border-radius: 999px;
  background: var(--surface-chip);
  color: transparent;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, min-width 0.15s ease;
}

.watch-badge.watched {
  border-color: transparent;
  background: var(--p-primary-color);
  color: var(--on-accent);
  box-shadow: 0 0 14px var(--glow);
}

.watch-badge.multi {
  min-width: 34px;
  padding: 0 0.55rem;
}

.watch-badge.pulse {
  animation: watch-badge-pulse 0.4s ease;
}

.watch-badge i,
.watch-badge > span {
  position: relative;
  z-index: 1;
}

.pop-text {
  position: absolute;
  top: -2px;
  left: 50%;
  z-index: 2;
  color: var(--p-primary-color);
  font-size: 0.7rem;
  font-weight: 800;
  white-space: nowrap;
  pointer-events: none;
  animation: watch-badge-pop 0.7s ease forwards;
}

@keyframes watch-badge-pulse {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.32);
  }
  60% {
    transform: scale(0.94);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes watch-badge-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, 4px) scale(0.8);
  }
  20% {
    opacity: 1;
    transform: translate(-50%, -2px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -20px) scale(1);
  }
}

.watch-popover {
  display: flex;
  flex-direction: column;
  min-width: 190px;
}

.popover-action {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.6rem 0.5rem;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 0.88rem;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: 4px;
}

.popover-action:hover {
  background: var(--surface-chip);
}

.popover-action i {
  width: 1em;
  color: var(--p-primary-color);
}

.popover-action-danger {
  color: var(--danger);
}

.popover-action-danger i {
  color: var(--danger);
}

.confirm-message {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

.dont-ask-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.85rem;
  color: var(--text-primary);
  cursor: pointer;
}
</style>
