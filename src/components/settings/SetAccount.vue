<script setup lang="ts">
// Account: con chi sei dentro, uscita e scheda per il cambio password, che si fa in una pagina a sé (prima stavano nel profilo e nella pagina Sicurezza).
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const confirm = useConfirm()
const { t } = useI18n({ useScope: 'global' })

const email = computed(() => auth.user?.email ?? '')

function logout() {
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
  <div class="sys-grid">
    <div class="sys-card glass acct-main">
      <h3>{{ t('settings.sys.accessTitle') }}</h3>
      <i18n-t keypath="settings.sys.accessText" tag="p" scope="global">
        <template #email><b>{{ email }}</b></template>
      </i18n-t>
      <div class="pf-row">
        <button type="button" class="pf-btn danger" @click="logout">{{ t('settings.sys.logout') }}</button>
      </div>
      <p class="sys-hint">{{ t('settings.sys.accessHint') }}</p>
    </div>

    <div class="sys-card glass pw-card">
      <h3>{{ t('settings.security.passwordSection') }}</h3>
      <p>{{ t('settings.sys.pwAsk') }}</p>
      <div class="pf-row">
        <RouterLink class="pf-btn" :to="{ name: 'password' }">{{ t('settings.sys.pwGo') }}</RouterLink>
      </div>
      <p class="sys-hint">{{ t('settings.sys.pwHint') }}</p>
    </div>
  </div>
</template>
