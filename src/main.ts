import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import { CardinalPreset } from './theme/cardinal'
import ToastService from 'primevue/toastservice'
import ConfirmationService from 'primevue/confirmationservice'
import 'primeicons/primeicons.css'
import './fonts.css'
import './style.css'
import './styles/profile.css'
import './styles/settings.css'
import './styles/nsfw.css'
import App from './App.vue'
import router from './router'
import { useThemeStore } from './stores/theme'
import { useLocaleStore } from './stores/locale'
import { i18n } from './i18n'
import { installFx } from './lib/fx'
import { vNsfwLogo } from './lib/nsfw'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(PrimeVue, {
  theme: {
    preset: CardinalPreset,
    options: {
      darkModeSelector: '.dark-mode',
      cssLayer: {
        name: 'primevue',
        order: 'theme, base, primevue',
      },
    },
  },
})
app.use(ToastService)
app.use(ConfirmationService)
app.directive('nsfw-logo', vNsfwLogo)

useThemeStore().apply()
await useLocaleStore().init()

app.mount('#app')
installFx()
