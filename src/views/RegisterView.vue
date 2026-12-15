<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Message from 'primevue/message'
import { useAuthStore } from '../stores/auth'
import AuthGate from '../components/AuthGate.vue'
import { supabase } from '../lib/supabase'

const auth = useAuthStore()
const router = useRouter()
const { t } = useI18n({ useScope: 'global' })

const NICKNAME_PATTERN = /^[a-zA-Z0-9_.]{3,20}$/

const email = ref('')
const nickname = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const loading = ref(false)
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const nicknameStatus = ref<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle')

const passwordsMismatch = computed(
  () => confirmPassword.value.length > 0 && password.value !== confirmPassword.value
)

let nicknameDebounce: ReturnType<typeof setTimeout> | undefined
let nicknameCheckToken = 0

async function checkNicknameAvailability(value: string) {
  const token = ++nicknameCheckToken
  const { data, error: rpcError } = await supabase.rpc('nickname_available', { p_nickname: value })
  if (token !== nicknameCheckToken) return
  if (rpcError) {
    nicknameStatus.value = 'idle'
    return
  }
  nicknameStatus.value = data ? 'available' : 'taken'
}

watch(nickname, (value) => {
  const trimmed = value.trim()
  nicknameCheckToken++
  if (nicknameDebounce) clearTimeout(nicknameDebounce)

  if (!trimmed) {
    nicknameStatus.value = 'idle'
    return
  }
  if (!NICKNAME_PATTERN.test(trimmed)) {
    nicknameStatus.value = 'invalid'
    return
  }
  nicknameStatus.value = 'checking'
  nicknameDebounce = setTimeout(() => checkNicknameAvailability(trimmed), 500)
})

async function handleSubmit() {
  error.value = ''

  const trimmedNickname = nickname.value.trim()
  if (!NICKNAME_PATTERN.test(trimmedNickname)) {
    nicknameStatus.value = 'invalid'
    error.value = t('auth.register.nicknameInvalid')
    return
  }

  if (password.value !== confirmPassword.value) {
    error.value = t('auth.register.passwordMismatch')
    return
  }

  loading.value = true
  try {
    const { data: available, error: rpcError } = await supabase.rpc('nickname_available', {
      p_nickname: trimmedNickname,
    })
    if (rpcError) throw rpcError
    if (!available) {
      nicknameStatus.value = 'taken'
      error.value = t('auth.register.nicknameTaken')
      return
    }

    await auth.signUp(email.value, password.value, trimmedNickname)
    if (!auth.session) {
      router.push({ name: 'register-confirm' })
    } else {
      router.push({ name: 'home' })
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('auth.register.genericError')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthGate :title="t('auth.register.submit')" :lead="t('auth.register.subtitle')" log="nuovo account">
    <form class="form" @submit.prevent="handleSubmit">
      <label class="field">
        <span class="field-label">{{ t('auth.register.email') }}</span>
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
            :placeholder="t('auth.register.emailPlaceholder')"
            class="input-el"
          />
        </div>
      </label>

      <label class="field">
        <span class="field-label">{{ t('auth.register.nickname') }}</span>
        <div
          class="input-row"
          :class="{
            'input-row-invalid': nicknameStatus === 'taken' || nicknameStatus === 'invalid',
            'input-row-valid': nicknameStatus === 'available',
          }"
        >
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          <input
            v-model="nickname"
            type="text"
            required
            autocomplete="username"
            minlength="3"
            maxlength="20"
            :placeholder="t('auth.register.nicknamePlaceholder')"
            class="input-el"
          />
          <svg
            v-if="nicknameStatus === 'available'"
            class="input-check"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
        <small v-if="nicknameStatus === 'taken'" class="mismatch">{{ t('auth.register.nicknameTaken') }}</small>
        <small v-else-if="nicknameStatus === 'invalid'" class="mismatch">{{ t('auth.register.nicknameInvalid') }}</small>
        <small v-else-if="nicknameStatus === 'checking'" class="hint">{{ t('common.loading') }}</small>
      </label>

      <label class="field">
        <span class="field-label">{{ t('auth.register.password') }}</span>
        <div class="input-row">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          <input
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            minlength="6"
            :placeholder="t('auth.register.passwordPlaceholder')"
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

      <label class="field">
        <span class="field-label">{{ t('auth.register.confirmPassword') }}</span>
        <div class="input-row" :class="{ 'input-row-invalid': passwordsMismatch }">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          <input
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            minlength="6"
            :placeholder="t('auth.register.confirmPasswordPlaceholder')"
            class="input-el"
          />
          <button
            type="button"
            class="input-toggle"
            :aria-label="showConfirmPassword ? t('auth.login.hidePassword') : t('auth.login.showPassword')"
            @click="showConfirmPassword = !showConfirmPassword"
          >
            <svg v-if="showConfirmPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.06M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
          </button>
        </div>
        <small v-if="passwordsMismatch" class="mismatch">{{ t('auth.register.passwordMismatch') }}</small>
      </label>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <button type="submit" class="submit-btn" :disabled="loading">
        <span v-if="loading" class="spinner"></span>
        <span v-else>{{ t('auth.register.submit') }}</span>
      </button>
    </form>

    <p class="footer-text">
      {{ t('auth.register.toggleLinkPrefix') }}
      <a href="#" class="footer-link" @click.prevent="router.push({ name: 'login' })">{{
        t('auth.register.toggleLinkAction')
      }}</a>
    </p>
  </AuthGate>
</template>

