<script setup lang="ts">
// Riepiloghi nel profilo, come in Cardinal: l'ultimo uscito sta "in evidenza" (grande, con le copertine che
// fluttuano) finché non lo apri e comunque per 30 giorni dall'uscita; gli altri, fino a 3 in tutto, in una
// striscia che scorre di lato, come le storie. Oltre 3, l'archivio con la ricerca per periodo.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProgressStore } from '../../stores/progress'
import { useAuthStore } from '../../stores/auth'
import { edition, nextEdition, wrappedData, type Edition, type Kind } from '../../lib/profile/wrapped'
import { DAY } from '../../lib/profile/library'
import PfDialog from './PfDialog.vue'
import YearViewer from './YearViewer.vue'

const { t } = useI18n({ useScope: 'global' })
const progress = useProgressStore()
const auth = useAuthStore()
const now = Date.now()

const seenKey = () => `watchnote-wrapped-seen:${auth.user?.id ?? ''}`
const readSeen = () => {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(seenKey()) || '[]'))
  } catch {
    return new Set<string>()
  }
}
const seen = ref(readSeen())
function markSeen(id: string) {
  const s = new Set(seen.value)
  s.add(id)
  seen.value = s
  try {
    localStorage.setItem(seenKey(), JSON.stringify([...s]))
  } catch {
    /* niente */
  }
}

const eds = computed(() => progress.editions(now))
const hero = computed(() => {
  const e = eds.value[0]
  return e && (!seen.value.has(e.id) || now - e.pub < 30 * DAY) ? e : null
})
const rest = computed(() => eds.value.filter((e) => e !== hero.value).slice(0, hero.value ? 2 : 3))
const next = nextEdition(now)
const data = (e: Edition) => wrappedData(progress.lib, e, progress.who, progress.got, progress.saved, Date.now())
const covers = (e: Edition) => data(e).top.slice(0, 3)
const title = (e: Edition) => t(`profile.wr.${e.kind}`, { Y: e.Y })
const period = (e: Edition) => t(e.kind === 'anno' ? 'profile.wr.periodAnno' : 'profile.wr.periodEstate', { Y: e.Y })
const storyTitle = (e: Edition) => t(e.kind === 'anno' ? 'profile.wr.storyAnno' : 'profile.wr.storyEstate', { Y: e.Y })

const open = ref<Edition | null>(null)
function show(e: Edition) {
  markSeen(e.id)
  open.value = e
}

/* archivio */
const archive = ref(false)
const years = computed(() => [...new Set(eds.value.map((e) => e.Y))].sort((a, b) => a - b))
const aFrom = ref(0)
const aTo = ref(0)
const aKind = ref<'' | Kind>('')
function openArchive() {
  aFrom.value = years.value[0]
  aTo.value = years.value.at(-1)!
  aKind.value = ''
  archive.value = true
}
const found = computed(() => {
  const [a, b] = aFrom.value <= aTo.value ? [aFrom.value, aTo.value] : [aTo.value, aFrom.value]
  return eds.value.filter((e) => e.Y >= a && e.Y <= b && (!aKind.value || e.kind === aKind.value))
})
defineExpose({ show: (id: string) => show(edition(+id.slice(0, 4), id.slice(5) as Kind)) })
</script>

<template>
  <section class="prof-wr" aria-labelledby="wr-h">
    <div class="sec-head">
      <h2 id="wr-h" class="h-sec">{{ t('profile.wr.title') }}</h2>
      <button v-if="eds.length > 3" class="pf-btn ghost" type="button" @click="openArchive">{{ t('profile.wr.all', { n: eds.length }) }}</button>
    </div>
    <button
      v-if="hero"
      type="button"
      class="wr-hero glass"
      :data-kind="hero.kind"
      :aria-label="`${title(hero)}, ${period(hero)}`"
      @click="show(hero)"
    >
      <span class="wr-hero-bg" aria-hidden="true" /><span class="wr-holo" aria-hidden="true" />
      <span class="wr-hero-y" aria-hidden="true">{{ hero.Y }}</span>
      <span class="wr-hero-t">
        <small>{{ seen.has(hero.id) ? t('profile.wr.last') : t('profile.wr.ready') }}</small>
        <b>{{ title(hero) }}</b>
        <span>{{ t('profile.wr.lead') }}</span>
        <span class="pf-btn primary">{{ t('profile.wr.open') }}</span>
      </span>
      <span class="wr-hero-cv" aria-hidden="true">
        <template v-for="(c, i) in covers(hero)" :key="c.id">
          <img v-if="c.thumb" :src="c.thumb" alt="" :style="{ '--i': i }" />
          <i v-else :style="{ '--i': i }" />
        </template>
      </span>
    </button>
    <div v-if="rest.length || !hero" class="wr-strip">
      <button
        v-for="e in rest"
        :key="e.id"
        type="button"
        class="wr-story"
        :data-kind="e.kind"
        :aria-label="`${title(e)}, ${period(e)}`"
        @click="show(e)"
      >
        <span class="wr-holo" aria-hidden="true" />
        <span class="wr-y" aria-hidden="true">{{ e.Y }}</span>
        <span class="wr-cv" aria-hidden="true">
          <template v-for="(c, i) in covers(e)" :key="c.id">
            <img v-if="c.thumb" :src="c.thumb" alt="" :style="{ '--i': i }" />
            <i v-else :style="{ '--i': i }" />
          </template>
        </span>
        <span class="wr-t"><b>{{ storyTitle(e) }}</b><small>{{ e.kind === 'anno' ? t('profile.wr.wholeYear') : t('profile.wr.halfYear') }}</small></span>
        <span v-if="!seen.has(e.id)" class="achv-new wr-new">{{ t('profile.wr.fresh') }}</span>
      </button>
      <div v-if="!hero && rest.length < 3" class="wr-story wr-next" :aria-label="t('profile.wr.nextLabel', { name: title(next) })">
        <span class="wr-y" aria-hidden="true">{{ next.Y }}</span>
        <span class="wr-t"><b>{{ storyTitle(next) }}</b><small>{{ t('profile.wr.soon') }}</small></span>
      </div>
    </div>
  </section>

  <PfDialog v-model:open="archive" :title="t('profile.wr.archive.title')" wide>
    <p class="dl-t">{{ t('profile.wr.archive.lead') }}</p>
    <form class="wa-form" @submit.prevent>
      <label>{{ t('profile.wr.archive.from') }} <select v-model.number="aFrom"><option v-for="y in years" :key="y" :value="y">{{ y }}</option></select></label>
      <label>{{ t('profile.wr.archive.to') }} <select v-model.number="aTo"><option v-for="y in years" :key="y" :value="y">{{ y }}</option></select></label>
      <div class="pf-seg" role="group" :aria-label="t('profile.wr.archive.which')">
        <button type="button" :aria-pressed="aKind === ''" @click="aKind = ''">{{ t('profile.achv.filter.all') }}</button>
        <button type="button" :aria-pressed="aKind === 'anno'" @click="aKind = 'anno'">{{ t('profile.wr.archive.year') }}</button>
        <button type="button" :aria-pressed="aKind === 'estate'" @click="aKind = 'estate'">{{ t('profile.wr.archive.summer') }}</button>
      </div>
    </form>
    <p class="pf-sub" aria-live="polite" style="margin: 0">
      {{ found.length ? t('profile.wr.archive.count', found.length) : t('profile.wr.archive.none') }}
    </p>
    <div class="wa-list">
      <button v-for="e in found" :key="e.id" type="button" class="wr-story" :data-kind="e.kind" @click="show(e)">
        <span class="wr-holo" aria-hidden="true" />
        <span class="wr-y" aria-hidden="true">{{ e.Y }}</span>
        <span class="wr-t"><b>{{ storyTitle(e) }}</b><small>{{ period(e) }}</small></span>
      </button>
    </div>
  </PfDialog>

  <YearViewer v-if="open" :edition="open" :data="data(open)" @close="open = null" />
</template>
