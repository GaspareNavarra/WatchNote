<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Message from 'primevue/message'
import { useAuthStore } from '../stores/auth'
import AuthGate from '../components/AuthGate.vue'

const auth = useAuthStore()
const router = useRouter()
const { t } = useI18n({ useScope: 'global' })

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const showPassword = ref(false)

async function handleSubmit() {
  error.value = ''
  loading.value = true
  try {
    await auth.signIn(email.value, password.value)
    router.push({ name: 'home' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('auth.login.genericError')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthGate :title="t('auth.login.submit')" :lead="t('auth.login.subtitle')" log="accesso">
    <form class="form" @submit.prevent="handleSubmit">
      <label class="field">
        <span class="field-label">{{ t('auth.login.email') }}</span>
        <div class="input-row">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          <input
            v-model="email"
            type="email"
            required
            autocomplete="email"
            :placeholder="t('auth.login.emailPlaceholder')"
            class="input-el"
          />
        </div>
      </label>

      <label class="field">
        <span class="field-label">{{ t('auth.login.password') }}</span>
        <div class="input-row">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          <input
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="current-password"
            minlength="6"
            :placeholder="t('auth.login.passwordPlaceholder')"
            class="input-el"
          />
          <button
            type="button"
            class="input-toggle"
            :aria-label="showPassword ? t('auth.login.hidePassword') : t('auth.login.showPassword')"
            @click="showPassword = !showPassword"
          >
            <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.06M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
          </button>
        </div>
      </label>

      <div class="forgot-row">
        <a href="#" class="forgot-link" @click.prevent>{{ t('auth.login.forgotPassword') }}</a>
      </div>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <button type="submit" class="submit-btn" :disabled="loading">
        <span v-if="loading" class="spinner"></span>
        <span v-else>{{ t('auth.login.submit') }}</span>
      </button>
    </form>

    <p class="footer-text">
      {{ t('auth.login.toggleLinkPrefix') }}
      <a href="#" class="footer-link" @click.prevent="router.push({ name: 'register' })">{{
        t('auth.login.toggleLinkAction')
      }}</a>
    </p>
  </AuthGate>
</template>

