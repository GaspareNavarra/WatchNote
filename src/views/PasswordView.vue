<script setup lang="ts">
// Cambio password: stesso "cancello" dell'accesso, ci si arriva dalla sezione Account delle impostazioni.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import Message from 'primevue/message'
import { useAuthStore } from '../stores/auth'
import AuthGate from '../components/AuthGate.vue'

const auth = useAuthStore()
const router = useRouter()
const toast = useToast()
const { t } = useI18n({ useScope: 'global' })

const email = computed(() => auth.user?.email ?? '')
const cur = ref('')
const next = ref('')
const again = ref('')
const show = ref({ cur: false, next: false, again: false })
const busy = ref(false)
const error = ref('')

const mismatch = computed(() => again.value.length > 0 && next.value !== again.value)
const ready = computed(() => !!cur.value && next.value.length >= 6 && next.value === again.value)

function back() {
  router.push({ name: 'settings', hash: '#set-account' })
}

async function submit() {
  if (!ready.value || busy.value) return
  error.value = ''
  busy.value = true
  try {
    // prima si controlla quella attuale, rientrando con la stessa email
    try {
      await auth.signIn(email.value, cur.value)
    } catch {
      error.value = t('settings.security.wrongCurrentPassword')
      return
    }
    await auth.updatePassword(next.value)
    toast.add({ severity: 'success', summary: t('settings.security.passwordToast.successSummary'), detail: t('settings.security.passwordToast.successDetail'), life: 3000 })
    back()
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('settings.security.passwordToast.errorSummary')
  } finally {
    busy.value = false
  }
}

const FIELDS = [
  { key: 'cur', label: 'settings.security.currentPasswordPlaceholder', auto: 'current-password' },
  { key: 'next', label: 'settings.security.newPasswordPlaceholder', auto: 'new-password' },
  { key: 'again', label: 'settings.security.confirmPasswordPlaceholder', auto: 'new-password' },
] as const
const model = { cur, next, again }
</script>

<template>
  <AuthGate class="pw-gate" :title="t('settings.sys.pwGo')" :lead="t('settings.sys.pwLead')" :log="t('settings.sys.pwLog')">
    <form class="form" novalidate @submit.prevent="submit">
      <!-- campo nascosto con l'email: aiuta i gestori di password a capire di che account si tratta -->
      <input type="email" autocomplete="username" :value="email" hidden readonly />

      <label v-for="f in FIELDS" :key="f.key" class="field">
        <span class="field-label">{{ t(f.label) }}</span>
        <div class="input-row" :class="{ 'input-row-invalid': f.key === 'again' && mismatch }">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          <input
            v-model="model[f.key].value"
            :type="show[f.key] ? 'text' : 'password'"
            :autocomplete="f.auto"
            :minlength="f.key === 'cur' ? undefined : 6"
            class="input-el"
          />
          <button
            type="button"
            class="input-toggle"
            :aria-label="show[f.key] ? t('settings.security.hidePassword') : t('settings.security.showPassword')"
            @click="show[f.key] = !show[f.key]"
          >
            <svg v-if="show[f.key]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.06M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
          </button>
        </div>
        <small v-if="f.key === 'next'" class="hint">{{ t('settings.sys.pwMin') }}</small>
        <small v-if="f.key === 'again' && mismatch" class="mismatch" role="alert">{{ t('settings.security.passwordMismatch') }}</small>
      </label>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <button type="submit" class="submit-btn" :disabled="busy || !ready">
        <span v-if="busy" class="spinner"></span>
        <span v-else>{{ t('settings.security.updatePassword') }}</span>
      </button>
    </form>

    <p class="footer-text">
      <a href="#" class="footer-link" @click.prevent="back">{{ t('settings.sys.pwBack') }}</a>
    </p>
  </AuthGate>
</template>

<style scoped>
/* qui c'è la barra di navigazione: il cancello non deve occupare tutta l'altezza dello schermo */
.pw-gate {
  min-height: calc(100dvh - var(--top-h, 0px) - 140px);
}
</style>
