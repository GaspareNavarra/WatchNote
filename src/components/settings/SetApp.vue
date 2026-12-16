<script setup lang="ts">
// WatchNote: suggerimenti (per tutti), versione e, solo per chi amministra, l'ingresso ai ticket.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import { useFeatureRequestsStore } from '../../stores/featureRequests'
import { useProfileStore } from '../../stores/profile'
import { getAppVersion } from '../../lib/appInfo'
import { useFmt } from '../../lib/profile/fmt'
import PfDialog from '../profile/PfDialog.vue'

const { t } = useI18n({ useScope: 'global' })
const toast = useToast()
const requests = useFeatureRequestsStore()
const profileStore = useProfileStore()
const f = useFmt()

const version = ref('')
onMounted(async () => {
  requests.fetchRequests()
  if (!profileStore.profile) profileStore.fetchProfile()
  version.value = await getAppVersion()
})

/* ---------------- Suggerisci un'idea ---------------- */
const title = ref('')
const desc = ref('')
const sending = ref(false)
const canSend = computed(() => !!title.value.trim() && requests.remainingToday > 0 && !sending.value)

async function send() {
  if (!canSend.value) return
  sending.value = true
  try {
    await requests.createRequest(title.value.trim(), desc.value.trim())
    title.value = desc.value = ''
    toast.add({ severity: 'success', summary: t('settings.requests.toast.successSummary'), detail: t('settings.requests.toast.successDetail'), life: 3000 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('settings.requests.toast.errorDetailFallback')
    toast.add({ severity: 'error', summary: t('settings.requests.toast.errorSummary'), detail: msg, life: 5000 })
  } finally {
    sending.value = false
  }
}

const listOpen = ref(false)
</script>

<template>
  <div class="sys-grid">
    <form class="sys-card glass" novalidate @submit.prevent="send">
      <h3>{{ t('settings.sys.ideaTitle') }}</h3>
      <p>{{ t('settings.requests.hint') }}</p>
      <input v-model="title" class="c-field" maxlength="120" :placeholder="t('settings.requests.titlePlaceholder')" :aria-label="t('settings.requests.titlePlaceholder')" />
      <textarea v-model="desc" class="c-field rq-desc" rows="3" maxlength="2000" :placeholder="t('settings.requests.descriptionPlaceholder')" :aria-label="t('settings.requests.descriptionPlaceholder')" />
      <p class="sys-hint" :class="{ 'rq-limit': requests.remainingToday === 0 }">
        {{ requests.remainingToday === 0 ? t('settings.requests.limitReached') : t('settings.requests.remaining', { count: requests.remainingToday }) }}
      </p>
      <div class="pf-row">
        <button type="submit" class="pf-btn primary" :disabled="!canSend">{{ t('settings.requests.submit') }}</button>
        <button type="button" class="pf-btn" @click="listOpen = true">
          {{ t('settings.sys.yours') }}
          <span v-if="requests.requests.length" class="rq-count mono">{{ requests.requests.length }}</span>
        </button>
      </div>
    </form>

    <div v-if="profileStore.isAdmin" class="sys-card glass tk-card">
      <h3>{{ t('settings.sys.ticketsTitle') }}</h3>
      <p>{{ t('settings.sys.ticketsHint') }}</p>
      <div class="pf-row">
        <RouterLink class="pf-btn primary" :to="{ name: 'tickets' }">{{ t('settings.sys.ticketsOpen') }}</RouterLink>
      </div>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.sys.versionTitle') }}</h3>
      <p>{{ t('settings.sys.versionText', { version: version || '…' }) }}</p>
    </div>
  </div>

  <PfDialog v-model:open="listOpen" :title="t('settings.sys.yours')">
    <p v-if="!requests.requests.length" class="pf-sub">{{ t('settings.sys.yoursEmpty') }}</p>
    <ul v-else class="rq-list">
      <li v-for="r in requests.requests" :key="r.id" class="rq-item">
        <div class="rq-head">
          <b>{{ r.title }}</b>
          <span class="rq-st mono" :data-st="r.status">{{ t(`settings.requests.status.${r.status}`) }}</span>
        </div>
        <p v-if="r.description" class="rq-text">{{ r.description }}</p>
        <template v-if="r.status === 'deleted'">
          <p v-if="r.previous_status" class="rq-text">
            {{ t('settings.requests.previousStatus', { status: t(`settings.requests.status.${r.previous_status}`) }) }}
          </p>
          <p class="rq-note">{{ r.deletion_reason || t('settings.requests.deletedNotice') }}</p>
        </template>
        <small class="mono">{{ f.date(Date.parse(r.created_at)) }}</small>
      </li>
    </ul>
  </PfDialog>
</template>
