<script setup lang="ts">
// Profilo, come in Cardinal: dall'alto chi sei (intestazione con livello), riepiloghi, prossimi traguardi,
// statistiche, obiettivi. Account e impostazioni stanno in Impostazioni. In modifica l'intestazione si modifica sul posto e il resto si attenua.
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useProfileStore } from '../stores/profile'
import { useTitlesStore } from '../stores/titles'
import { useFriendsStore } from '../stores/friends'
import { useProgressStore } from '../stores/progress'
import BackButton from '../components/BackButton.vue'
import ProfileHead from '../components/profile/ProfileHead.vue'
import ProfileWrapped from '../components/profile/ProfileWrapped.vue'
import ProfileNext from '../components/profile/ProfileNext.vue'
import ProfileStats from '../components/profile/ProfileStats.vue'
import ProfileAchievements from '../components/profile/ProfileAchievements.vue'
import TrackDialog from '../components/profile/TrackDialog.vue'

const profileStore = useProfileStore()
const titlesStore = useTitlesStore()
const friendsStore = useFriendsStore()
const progress = useProgressStore()
const route = useRoute()
const router = useRouter()

const editing = ref(route.query.edit === '1')
const track = ref<string | null>(null)
const achvEl = ref<InstanceType<typeof ProfileAchievements>>()
// la modifica si apre anche da un link (?edit=1, dal pannello di un obiettivo); chiudendola il link si pulisce
watch(
  () => route.query.edit,
  (v) => (editing.value = v === '1')
)
watch(editing, (v) => {
  if (!v && route.query.edit) router.replace({ query: {} })
})

function jumpAchv() {
  const el = (achvEl.value?.$el as HTMLElement | undefined) ?? document.querySelector('.prof-achv')
  el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}

onMounted(async () => {
  if (!profileStore.profile) await profileStore.fetchProfile()
  if (titlesStore.titles.length === 0) await titlesStore.fetchTitles()
  await Promise.all([titlesStore.fetchAllEpisodes(), friendsStore.friends.length ? null : friendsStore.fetchFriends()])
  progress.check()
})

</script>

<template>
  <div class="page">
    <BackButton class="back" />
    <section class="prof" :class="{ 'prof-editing': editing }">
      <ProfileHead v-model:editing="editing" @level-jump="jumpAchv" />
      <div class="prof-rest" :inert="editing || undefined">
        <ProfileWrapped />
        <ProfileNext @track="track = $event" @all="jumpAchv" />
        <ProfileStats />
        <ProfileAchievements ref="achvEl" @track="track = $event" />
      </div>
    </section>
    <TrackDialog v-model:track="track" />
  </div>
</template>

<style scoped>
.page {
  max-width: 1320px;
  margin: 0 auto;
  padding: calc(1.25rem + env(safe-area-inset-top)) 1.25rem 1.25rem;
}
.back {
  margin-bottom: 1rem;
}

/* su computer la pagina prende tutta la larghezza */
@media (min-width: 861px) {
  .page {
    max-width: none;
    padding-inline: var(--page-x);
  }
}
</style>
