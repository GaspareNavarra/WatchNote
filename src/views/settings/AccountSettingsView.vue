<script setup lang="ts">
// Profilo, come in Cardinal: dall'alto chi sei (intestazione con livello), riepiloghi, prossimi traguardi,
// statistiche, obiettivi, account. In modifica l'intestazione si modifica sul posto e il resto si attenua.
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import { useAuthStore } from '../../stores/auth'
import { useProfileStore } from '../../stores/profile'
import { useTitlesStore } from '../../stores/titles'
import { useFriendsStore } from '../../stores/friends'
import { useProgressStore } from '../../stores/progress'
import SettingsListItem from '../../components/SettingsListItem.vue'
import BackButton from '../../components/BackButton.vue'
import ProfileHead from '../../components/profile/ProfileHead.vue'
import ProfileWrapped from '../../components/profile/ProfileWrapped.vue'
import ProfileNext from '../../components/profile/ProfileNext.vue'
import ProfileStats from '../../components/profile/ProfileStats.vue'
import ProfileAchievements from '../../components/profile/ProfileAchievements.vue'
import TrackDialog from '../../components/profile/TrackDialog.vue'

const auth = useAuthStore()
const profileStore = useProfileStore()
const titlesStore = useTitlesStore()
const friendsStore = useFriendsStore()
const progress = useProgressStore()
const route = useRoute()
const router = useRouter()
const confirm = useConfirm()
const { t } = useI18n({ useScope: 'global' })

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

function handleLogout() {
  confirm.require({
    message: t('settings.session.confirm.message'),
    header: t('settings.session.confirm.header'),
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: t('settings.session.confirm.accept'),
    rejectLabel: t('settings.session.confirm.reject'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      await auth.signOut()
      router.push({ name: 'login' })
    },
  })
}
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

        <section class="prof-acct" aria-labelledby="acct-h">
          <div class="sec-head"><h2 id="acct-h" class="h-sec">{{ t('profile.acct.title') }}</h2></div>
          <div class="acct-card glass">
            <small>{{ t('profile.acct.email') }}</small>
            <span>{{ auth.user?.email }}</span>
          </div>
          <SettingsListItem :title="t('settings.security.title')" :subtitle="t('settings.security.subtitle')" @click="router.push({ name: 'settings-security' })">
            <template #icon><i class="pi pi-lock"></i></template>
          </SettingsListItem>
          <div class="logout-section">
            <Button :label="t('settings.session.logoutButton')" icon="pi pi-sign-out" severity="danger" text class="logout-btn" @click="handleLogout" />
          </div>
        </section>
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
.logout-section {
  border: 1px solid var(--edge-soft);
  border-radius: 8px;
  padding: 4px;
}
.logout-btn {
  width: 100%;
  justify-content: center;
  padding: 13px 16px;
  font-weight: 600;
  border-radius: 8px;
  background: transparent;
}
.logout-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}

/* su computer la pagina prende tutta la larghezza */
@media (min-width: 861px) {
  .page {
    max-width: none;
    padding-inline: var(--page-x);
  }
}
</style>
