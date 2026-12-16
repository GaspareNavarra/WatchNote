<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useNavPreferencesStore } from '../stores/navPreferences'
import { useChatStore } from '../stores/chat'
import { useFriendsStore } from '../stores/friends'
import { useAuthStore } from '../stores/auth'
import { useNotificationsStore } from '../stores/notifications'
import { useProfileStore } from '../stores/profile'
import type { MessageRow } from '../types/database'
import BrandMark from './BrandMark.vue'
import NsfwExit from './nsfw/NsfwExit.vue'
import { NSFW_RED, useNsfwStore } from '../stores/nsfw'
import { useThemeStore } from '../stores/theme'

// La barra delle pagine di Cardinal: su computer sta in una testata fissa in alto con il marchio,
// su telefono è una pastiglia di vetro fissa in basso. Una pastiglia del colore di sistema
// (con un anello staccato attorno) scorre sotto la voce attiva.

const route = useRoute()
const { t } = useI18n({ useScope: 'global' })
const navPreferences = useNavPreferencesStore()
const activeTab = computed(() => route.meta.tab as string | undefined)
const chatStore = useChatStore()
const friendsStore = useFriendsStore()
const auth = useAuthStore()
const notifications = useNotificationsStore()
const profileStore = useProfileStore()
const nsfw = useNsfwStore()
const theme = useThemeStore()
// il logo: tocco breve = disturbo, pressione lunga = modalità +18 (per uscire l'onda è del tuo colore)
const logo = {
  enabled: () => true,
  color: () => (nsfw.on ? theme.accent : NSFW_RED),
  fire: () => nsfw.request(),
}

// Foto profilo in alto a destra, in tutte le pagine
const avatarError = ref(false)
const avatarUrl = computed(() => (avatarError.value ? null : profileStore.profile?.avatar_url ?? null))
watch(() => profileStore.profile?.avatar_url, () => (avatarError.value = false))
const profileActive = computed(() => route.name === 'profile')

// Icone a tratto come quelle di Cardinal (24×24, stroke currentColor)
const items = computed(() => [
  { tab: 'home', to: { name: 'home' }, label: t('nav.home'), icon: 'M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { tab: 'search', to: { name: 'search' }, label: t('nav.search'), icon: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21' },
  { tab: 'chat', to: { name: 'chat' }, label: t('nav.chat'), icon: 'M4 5h16v11H9l-5 4z' },
  { tab: 'settings', to: { name: 'settings' }, label: t('nav.settings'), icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4' },
])

/* ---------- Pastiglia che scorre ---------- */
const navEl = ref<HTMLElement | null>(null)
const mark = ref({ x: 0, w: 0, on: false, instant: true })

function moveMark(instant = false) {
  const nav = navEl.value
  const cur = nav?.querySelector<HTMLElement>('a.active')
  if (!nav || !cur || !cur.offsetWidth) {
    mark.value.on = false
    return
  }
  mark.value = { x: cur.offsetLeft, w: cur.offsetWidth, on: true, instant: instant || !mark.value.on }
}

function onResize() {
  moveMark(true)
}

watch(activeTab, () => nextTick(() => moveMark()))

/* ---------- Su telefono si nasconde scorrendo in giù (preferenza in Impostazioni) ---------- */
const SCROLL_THRESHOLD = 6
const TOP_OFFSET = 24
const visible = ref(true)
let lastScrollY = 0

function onScroll() {
  if (!navPreferences.autoHide) return
  const currentY = Math.max(window.scrollY, 0)
  if (currentY <= TOP_OFFSET) {
    visible.value = true
  } else {
    const delta = currentY - lastScrollY
    if (delta > SCROLL_THRESHOLD) visible.value = false
    else if (delta < -SCROLL_THRESHOLD) visible.value = true
  }
  lastScrollY = currentY
}

watch(
  () => route.fullPath,
  () => {
    lastScrollY = window.scrollY
    visible.value = true
  },
)

watch(
  () => navPreferences.autoHide,
  (enabled) => {
    if (!enabled) visible.value = true
  },
)

// This component only exists while logged in (see App.vue's v-if), so onMounted/onUnmounted
// fire exactly once per login session — enough to populate the badge and keep a single
// app-wide realtime subscription alive without waiting for a Chat tab visit.
const hasChatNotification = computed(() => chatStore.hasUnread || friendsStore.incomingRequests.length > 0)

function handleGlobalMessage(message: MessageRow) {
  if (message.sender_id === auth.user?.id) return
  chatStore.fetchConversations()

  // Already looking at that exact conversation — its own subscription already
  // updates the screen and marks it read, a system notification would be redundant.
  const openConversationFriendId = route.name === 'chat-conversation' ? (route.params.friendId as string) : null
  if (openConversationFriendId === message.sender_id) return

  const sender = friendsStore.friends.find((f) => f.id === message.sender_id)
  notifications.notify(sender?.nickname ?? t('chat.notification.fallbackTitle'), message.body)
}

onMounted(() => {
  document.documentElement.classList.add('has-top')
  lastScrollY = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  // i caratteri cambiano la larghezza delle voci: si misura di nuovo quando sono pronti
  document.fonts?.ready.then(() => moveMark(true))
  nextTick(() => moveMark(true))
  if (!profileStore.profile) profileStore.fetchProfile()
  chatStore.fetchConversations()
  friendsStore.fetchFriends()
  friendsStore.fetchIncomingRequests()
  chatStore.subscribeToInbox(handleGlobalMessage)
})

onUnmounted(() => {
  document.documentElement.classList.remove('has-top')
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  chatStore.unsubscribeInbox()
})
</script>

<template>
  <header class="top">
    <RouterLink v-nsfw-logo="logo" :to="{ name: 'home' }" class="brand" data-nsfw-logo aria-label="WatchNote">
      <BrandMark />
      <span class="brand-word wave-word">WatchNote</span>
    </RouterLink>

    <nav ref="navEl" class="nav" :class="{ 'nav-hidden': !visible }" :aria-label="t('nav.label')">
      <span
        class="nav-mark"
        :class="{ on: mark.on, instant: mark.instant }"
        :style="{ '--x': `${mark.x}px`, '--w': `${mark.w}px` }"
        aria-hidden="true"
      ></span>
      <RouterLink
        v-for="item in items"
        :key="item.tab"
        :to="item.to"
        :class="{ active: activeTab === item.tab }"
        :aria-current="activeTab === item.tab ? 'page' : undefined"
      >
        <span class="icon-wrap">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>
          <span v-if="item.tab === 'chat' && hasChatNotification" class="nav-dot"></span>
        </span>
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>

    <div class="top-right">
      <NsfwExit v-if="nsfw.on" />
      <RouterLink
        :to="{ name: 'profile' }"
        class="me"
        :class="{ active: profileActive }"
        :aria-label="t('settings.account.title')"
        :aria-current="profileActive ? 'page' : undefined"
      >
        <span v-if="profileStore.profile?.nickname" class="me-name">{{ profileStore.profile.nickname }}</span>
        <span class="me-pic">
          <img v-if="avatarUrl" :src="avatarUrl" alt="" @error="avatarError = true" />
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
        </span>
      </RouterLink>
    </div>
  </header>
</template>

<style>
:root.has-top {
  --top-h: 68px;
  /* la testata copre già la tacca del telefono: le pagine non la contano due volte */
  --safe-top: 0px;
}
@media (max-width: 860px) {
  :root.has-top {
    --top-h: calc(58px + env(safe-area-inset-top));
  }
}
</style>

<style scoped>
/* ---------- Testata in alto (su telefono solo marchio e profilo: il menu va in basso) ---------- */
.top {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 60;
  height: var(--top-h);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 0 clamp(16px, 4vw, 40px);
  border-bottom: 1px solid var(--edge-soft);
  background-color: var(--void);
}
.top::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--accent) 4%, transparent));
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  justify-self: start;
  text-decoration: none;
  color: var(--accent);
}
.brand-word {
  font-weight: 600;
  font-size: 1.3125rem;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--ink);
  text-shadow: 0 0 18px var(--glow);
}

/* ---------- Profilo (e mini divieto +18), in alto a destra ---------- */
.top-right {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.me {
  justify-self: end;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 100%;
  padding: 3px 3px 3px 12px;
  border: 1px solid transparent;
  border-radius: 999px;
  text-decoration: none;
  color: var(--ink);
  transition: border-color .2s, background-color .2s;
}
.me:hover,
.me.active {
  border-color: var(--edge);
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}
.me-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: .875rem;
  font-weight: 500;
}
.me-pic {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  overflow: hidden;
  border-radius: 50%;
  color: var(--ink);
  background: color-mix(in srgb, var(--accent) 22%, rgba(10, 11, 26, .6));
  border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent);
  box-shadow: 0 0 14px color-mix(in srgb, var(--accent) 25%, transparent);
}
.me.active .me-pic {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--void), 0 0 0 4px var(--accent), 0 0 18px var(--glow);
}
.me-pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.me-pic svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
}

/* ---------- Menu ---------- */
.nav {
  position: relative;
  isolation: isolate;
  display: flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--edge);
  border-radius: 999px;
}
/* vetro su uno strato a parte: con il backdrop-filter sul menu, Safari su iPhone perdeva icone e scritte scorrendo */
.nav::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -2;
  border-radius: inherit;
  pointer-events: none;
  background: var(--panel);
  -webkit-backdrop-filter: blur(var(--blur));
  backdrop-filter: blur(var(--blur));
}
.nav a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 999px;
  text-decoration: none;
  color: var(--dim);
  font-size: .875rem;
  font-weight: 500;
  white-space: nowrap;
  touch-action: manipulation;
  transition: color .2s;
}
.nav svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.nav a:hover {
  color: var(--ink);
}
.nav a.active {
  color: var(--on-accent);
}
.nav a.active:focus-visible {
  outline: none;
}

.nav-mark {
  position: absolute;
  z-index: -1;
  top: 4px;
  bottom: 4px;
  left: 0;
  width: var(--w, 0);
  transform: translateX(var(--x, 0));
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 18px var(--glow);
  /* anello staccato dalla pastiglia, come in Cardinal */
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  opacity: 0;
  will-change: transform, width;
  transition:
    transform .42s cubic-bezier(.3, 1.3, .5, 1),
    width .42s cubic-bezier(.3, 1.3, .5, 1),
    opacity .2s;
}
.nav-mark.on {
  opacity: 1;
}
.nav-mark.instant {
  transition: opacity .2s;
}

.icon-wrap {
  position: relative;
  display: inline-flex;
}
.nav-dot {
  position: absolute;
  top: -2px;
  right: -5px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger);
  box-shadow: 0 0 0 2px var(--void), 0 0 10px var(--danger);
}

/* ---------- Telefono: testata con marchio e profilo, menu fisso in basso ---------- */
@media (max-width: 860px) {
  .top {
    grid-template-columns: 1fr auto;
    gap: 10px;
    padding: env(safe-area-inset-top) 1.1rem 0;
  }
  .brand-word {
    font-size: 1.05rem;
  }
  .me {
    padding-left: 10px;
  }
  .me-name {
    max-width: 30vw;
  }
  .nav {
    position: fixed;
    left: 50%;
    bottom: calc(14px + env(safe-area-inset-bottom));
    z-index: 60;
    transform: translateX(-50%);
    box-shadow: 0 10px 40px rgba(0, 0, 0, .5);
    will-change: transform;
    transition: transform .25s ease, opacity .25s ease;
    /* vetro chiaro alla iOS, tinto del colore di sistema */
    border-color: color-mix(in srgb, var(--accent) 30%, rgba(255, 255, 255, .12));
  }
  .nav::before {
    background:
      radial-gradient(120% 140% at 50% -20%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%),
      linear-gradient(180deg, rgba(255, 255, 255, .07), rgba(10, 11, 26, .28));
    -webkit-backdrop-filter: blur(12px) saturate(170%);
    backdrop-filter: blur(12px) saturate(170%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .16), inset 0 0 22px color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .nav a {
    flex-direction: column;
    gap: 2px;
    padding: 8px 16px;
    font-size: 11px;
  }
  /* voci non selezionate leggibili sul vetro chiaro */
  .nav a:not(.active) {
    color: color-mix(in srgb, var(--ink) 88%, var(--accent));
    font-weight: 600;
    text-shadow: 0 1px 3px rgba(5, 6, 16, .9);
  }
  .nav a:not(.active) svg {
    stroke-width: 2;
    filter: drop-shadow(0 1px 2px rgba(5, 6, 16, .9));
  }
  .nav-hidden {
    transform: translateX(-50%) translateY(160%);
    opacity: 0;
    pointer-events: none;
  }
}

@media (max-width: 400px) {
  .nav a {
    padding: 8px 12px;
  }
}
</style>
