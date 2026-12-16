import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    // un indirizzo con #sezione porta alla sezione (la pagina si carica a parte: aspetta un attimo)
    if (to.hash) return new Promise((ok) => setTimeout(() => ok({ el: to.hash, top: 80, behavior: 'smooth' }), 250))
    return { top: 0 }
  },
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue'),
      meta: { public: true },
    },
    {
      path: '/register/confirm',
      name: 'register-confirm',
      component: () => import('../views/RegisterConfirmView.vue'),
      meta: { public: true },
    },
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { tab: 'home' },
    },
    {
      path: '/search',
      name: 'search',
      component: () => import('../views/SearchView.vue'),
      meta: { tab: 'search' },
    },
    {
      path: '/titles/:id',
      name: 'title-detail',
      component: () => import('../views/TitleDetailView.vue'),
      props: true,
      meta: { tab: 'home' },
    },
    {
      path: '/titles/preview/:type/:externalId',
      name: 'title-preview',
      component: () => import('../views/TitleDetailView.vue'),
      props: true,
      meta: { tab: 'home' },
    },
    {
      path: '/chat',
      name: 'chat',
      component: () => import('../views/ChatView.vue'),
      meta: { tab: 'chat' },
    },
    {
      path: '/chat/friends',
      name: 'chat-friends',
      component: () => import('../views/FriendsView.vue'),
      meta: { tab: 'chat' },
    },
    {
      path: '/chat/with/:friendId',
      name: 'chat-conversation',
      component: () => import('../views/ChatConversationView.vue'),
      props: true,
      meta: { tab: 'chat' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/SettingsView.vue'),
      meta: { tab: 'settings' },
    },
    {
      // il profilo è una pagina a sé: non accende nessuna voce della barra, solo l'immagine in alto a destra
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
    },
    { path: '/settings/account', redirect: '/profile' },
    // tema, sicurezza e richieste ora sono sezioni della pagina Impostazioni: i vecchi indirizzi portano lì
    { path: '/settings/theme', redirect: { name: 'settings', hash: '#set-look' } },
    {
      // cambio password: pagina a sé nello stile dell'accesso, ci si arriva dalla sezione Account
      path: '/settings/password',
      name: 'password',
      component: () => import('../views/PasswordView.vue'),
      meta: { tab: 'settings' },
    },
    { path: '/settings/security', redirect: '/settings/password' },
    { path: '/settings/requests', redirect: { name: 'settings', hash: '#set-app' } },
    { path: '/settings/tickets', redirect: '/tickets' },
    {
      // solo per chi amministra: la pagina rimanda alle impostazioni gli altri
      path: '/tickets',
      name: 'tickets',
      component: () => import('../views/TicketsView.vue'),
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.initialized) {
    await auth.init()
  }

  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (to.name === 'login' && auth.isAuthenticated) {
    return { name: 'home' }
  }
  return true
})

export default router
