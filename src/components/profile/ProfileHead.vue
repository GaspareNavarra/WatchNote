<script setup lang="ts">
// Intestazione del profilo, come in Cardinal: sfondo (già pronto o una foto), immagine nella cornice olografica,
// nome e #codice amico, livello, descrizione. In modifica l'intestazione resta identica e si modifica sul posto:
// i testi diventano campi, sull'immagine e in alto a destra compaiono le icone. Si salva tutto insieme con Salva.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'
import ProgressSpinner from 'primevue/progressspinner'
import { useProfileStore } from '../../stores/profile'
import { useProgressStore } from '../../stores/progress'
import AvatarCropModal from '../AvatarCropModal.vue'
import LevelLine from './LevelLine.vue'
import PfDialog from './PfDialog.vue'
import { vReveal } from '../../lib/fx'

const BANNERS = ['vetro', 'griglia', 'scansione', 'pellicola', 'schermi', 'aurora'] as const

const props = defineProps<{ editing: boolean }>()
// l'intestazione entra con l'animazione solo all'apertura della pagina, non tornando dalla modifica
const enter = ref(!props.editing)
watch(() => props.editing, (v) => v && (enter.value = false))
const emit = defineEmits<{ 'update:editing': [boolean]; levelJump: [] }>()
const { t } = useI18n({ useScope: 'global' })
const toast = useToast()
const store = useProfileStore()
const progress = useProgressStore()

const p = computed(() => store.profile)
const name = computed(() => p.value?.nickname || t('profile.namePh'))
const initial = computed(() => (p.value?.nickname?.[0] ?? '?').toUpperCase())
const avatarBroken = ref(false)
watch(() => p.value?.avatar_url, () => (avatarBroken.value = false))
const avatar = computed(() => (avatarBroken.value ? null : p.value?.avatar_url ?? null))
const banner = computed(() => p.value?.banner ?? 'vetro')
const bannerImg = computed(() => p.value?.banner_img ?? null)
const hasBannerColumn = computed(() => p.value?.banner !== undefined)

/* ---------------- modifica ---------------- */
const fName = ref('')
const fBio = ref('')
const fBanner = ref('vetro')
/** foto dello sfondo: indirizzo già salvato, o anteprima locale di una foto nuova */
const fBannerImg = ref<string | null>(null)
let newBanner: Blob | null = null
/** immagine del profilo: null = nessuna, stringa = indirizzo (salvato o anteprima) */
const fAvatar = ref<string | null>(null)
let newAvatar: Blob | null | undefined // undefined = non toccata, null = tolta
const saving = ref(false)
const msg = ref('')
const avMenu = ref(false)
const bnOpen = ref(false)
const cropOpen = ref(false)
const cropFile = ref<File | null>(null)
const avFile = ref<HTMLInputElement>()
const bnFile = ref<HTMLInputElement>()
const nameIn = ref<HTMLInputElement>()
const urls: string[] = []
const local = (b: Blob) => {
  const u = URL.createObjectURL(b)
  urls.push(u)
  return u
}

function startEdit() {
  fName.value = p.value?.nickname ?? ''
  fBio.value = p.value?.bio ?? ''
  fBanner.value = banner.value
  fBannerImg.value = bannerImg.value
  fAvatar.value = avatar.value
  newBanner = null
  newAvatar = undefined
  msg.value = ''
  avMenu.value = false
  setTimeout(() => nameIn.value?.focus({ preventScroll: true }), 50)
}
watch(() => props.editing, (v) => v && startEdit(), { immediate: true })

const shownBanner = computed(() => (props.editing ? fBanner.value : banner.value))
const shownBannerImg = computed(() => (props.editing ? fBannerImg.value : bannerImg.value))
const shownAvatar = computed(() => (props.editing ? fAvatar.value : avatar.value))

function pickAvatar(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  avMenu.value = false
  if (!file) return
  cropFile.value = file
  cropOpen.value = true
}
function onCrop(blob: Blob) {
  cropOpen.value = false
  newAvatar = blob
  fAvatar.value = local(blob)
}
function clearAvatar() {
  avMenu.value = false
  newAvatar = null
  fAvatar.value = null
}

/** la foto dello sfondo si rimpicciolisce (lato lungo 1600 px, JPEG): basta per l'intestazione e si carica presto */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) })
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height)
  return new Promise((r, j) => cv.toBlob((b) => (b ? r(b) : j(new Error('blob'))), 'image/jpeg', 0.86))
}
async function pickBanner(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    newBanner = await shrink(file)
    fBannerImg.value = local(newBanner)
    fBanner.value = 'foto'
  } catch {
    toast.add({ severity: 'error', summary: t('profile.avatar.error'), life: 4000 })
  }
}

async function save() {
  saving.value = true
  msg.value = ''
  try {
    const patch: Parameters<typeof store.updateProfile>[0] = { nickname: fName.value.trim(), bio: fBio.value.trim() }
    if (newAvatar === null) patch.avatar_url = null
    else if (newAvatar) patch.avatar_url = await store.uploadImage('avatar', newAvatar)
    if (hasBannerColumn.value) {
      if (fBanner.value === 'foto' && newBanner) patch.banner_img = await store.uploadImage('banner', newBanner)
      patch.banner = fBanner.value === 'foto' && !(patch.banner_img || fBannerImg.value) ? 'vetro' : fBanner.value
    }
    await store.updateProfile(patch)
    toast.add({ severity: 'success', summary: t('profile.saved'), life: 2500 })
    emit('update:editing', false)
    progress.check()
  } catch (e) {
    msg.value = e instanceof Error && e.message ? e.message : t('profile.saveError')
  } finally {
    saving.value = false
  }
}

/* ---------------- codice amico e immagine a tutto schermo ---------------- */
async function copyCode() {
  if (!p.value?.friend_code) return
  await navigator.clipboard?.writeText(`#${p.value.friend_code}`)
  toast.add({ severity: 'success', summary: t('profile.copied'), life: 2000 })
}
const viewer = ref(false)
const viewerOn = ref(false)
let viewerFrom: HTMLElement | null = null
function openViewer(e: Event) {
  viewerFrom = e.currentTarget as HTMLElement
  viewer.value = true
  requestAnimationFrame(() => requestAnimationFrame(() => (viewerOn.value = true)))
  addEventListener('keydown', onKey)
}
function closeViewer() {
  viewerOn.value = false
  removeEventListener('keydown', onKey)
  setTimeout(() => {
    viewer.value = false
    viewerFrom?.focus({ preventScroll: true })
  }, 220)
}
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeViewer()
const onDocClick = (e: MouseEvent) => {
  if (avMenu.value && !(e.target as Element).closest('.av-tools')) avMenu.value = false
}
addEventListener('click', onDocClick)
onBeforeUnmount(() => {
  removeEventListener('click', onDocClick)
  removeEventListener('keydown', onKey)
  urls.forEach((u) => URL.revokeObjectURL(u))
})
</script>

<template>
  <component
    :is="editing ? 'form' : 'header'"
    v-reveal="enter"
    class="prof-head glass"
    :class="{ 'is-editing': editing }"
    :aria-label="editing ? t('profile.edit') : undefined"
    novalidate
    @submit.prevent="save"
  >
    <div class="ph-bg" :data-bg="shownBanner === 'foto' && shownBannerImg ? 'foto' : shownBanner" aria-hidden="true">
      <img v-if="shownBanner === 'foto' && shownBannerImg" :src="shownBannerImg" alt="" />
    </div>

    <template v-if="editing">
      <button type="button" class="ph-tool" :aria-label="t('profile.bg.change')" :title="t('profile.bg.change')" @click="bnOpen = true">
        <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>
      </button>
      <div class="av-edit">
        <figure class="pf-holo prof-av">
          <span class="pf-corner tl" /><span class="pf-corner tr" /><span class="pf-corner bl" /><span class="pf-corner br" />
          <img v-if="fAvatar" :src="fAvatar" :alt="t('profile.avatar.label')" />
          <span v-else class="av-initial" aria-hidden="true">{{ (fName[0] ?? '?').toUpperCase() }}</span>
        </figure>
        <div class="av-tools">
          <button
            type="button"
            class="av-tool"
            :aria-label="t('profile.avatar.label')"
            :title="t('profile.avatar.label')"
            :aria-expanded="avMenu"
            @click="avMenu = !avMenu"
          >
            <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <div class="av-menu" :class="{ open: avMenu }">
            <button type="button" class="av-opt" :tabindex="avMenu ? 0 : -1" @click="avFile?.click()">
              <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              <span>{{ fAvatar ? t('profile.avatar.change') : t('profile.avatar.choose') }}</span>
            </button>
            <button v-if="fAvatar" type="button" class="av-opt danger" :tabindex="avMenu ? 0 : -1" @click="clearAvatar">
              <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
              <span>{{ t('profile.avatar.remove') }}</span>
            </button>
          </div>
        </div>
        <input ref="avFile" type="file" accept="image/*" hidden @change="pickAvatar" />
      </div>
      <div class="prof-id">
        <h1 class="prof-name pe-name">
          <input
            ref="nameIn"
            v-model="fName"
            class="pe-in"
            maxlength="24"
            :placeholder="t('profile.namePh')"
            :aria-label="t('profile.namePh')"
            autocomplete="nickname"
          />
          <span v-if="p?.friend_code" class="prof-tag">#{{ p.friend_code }}</span>
        </h1>
        <LevelLine fixed />
        <div class="pe-bio">
          <textarea v-model="fBio" class="pe-in prof-bio" maxlength="160" rows="3" :placeholder="t('profile.bioPh')" :aria-label="t('settings.account.bio')" />
          <small class="pf-count mono">{{ fBio.length }}/160</small>
        </div>
        <p v-if="msg" class="pe-msg" role="status">{{ msg }}</p>
        <p v-else-if="!hasBannerColumn" class="pe-msg" style="color: var(--dim)">{{ t('profile.needsDb') }}</p>
        <div class="pf-row pe-act">
          <button class="pf-btn primary" type="submit" :disabled="saving || !fName.trim()">{{ t('profile.save') }}</button>
          <button class="pf-btn ghost" type="button" :disabled="saving" @click="emit('update:editing', false)">{{ t('profile.cancel') }}</button>
          <ProgressSpinner v-if="saving" style="width: 1.4rem; height: 1.4rem; margin: 0" stroke-width="5" />
        </div>
      </div>
    </template>

    <template v-else>
      <button v-if="shownAvatar" type="button" class="prof-av-btn" :aria-label="t('profile.avatar.open')" @click="openViewer">
        <figure class="pf-holo prof-av">
          <span class="pf-corner tl" /><span class="pf-corner tr" /><span class="pf-corner bl" /><span class="pf-corner br" />
          <img :src="shownAvatar" :alt="t('profile.avatar.label')" @error="avatarBroken = true" />
        </figure>
      </button>
      <figure v-else class="pf-holo prof-av">
        <span class="pf-corner tl" /><span class="pf-corner tr" /><span class="pf-corner bl" /><span class="pf-corner br" />
        <span class="av-initial" aria-hidden="true">{{ initial }}</span>
      </figure>
      <div class="prof-id">
        <h1 class="prof-name">
          <span>{{ name }}</span>
          {{ ' ' }}
          <button
            v-if="p?.friend_code"
            type="button"
            class="prof-tag"
            :title="t('profile.codeCopy', { code: p.friend_code })"
            :aria-label="t('profile.codeCopy', { code: p.friend_code })"
            @click="copyCode"
          >#{{ p.friend_code }}</button>
        </h1>
        <LevelLine @jump="emit('levelJump')" />
        <p class="prof-bio" :class="{ 'is-empty': !p?.bio }">{{ p?.bio || t('profile.noBio') }}</p>
        <button type="button" class="pf-btn prof-edit" @click="emit('update:editing', true)">
          <svg viewBox="0 0 24 24"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          {{ t('profile.edit') }}
        </button>
      </div>
    </template>
  </component>

  <PfDialog v-model:open="bnOpen" :title="t('profile.bg.title')" wide>
    <div class="bn-grid">
      <button
        v-for="b in BANNERS"
        :key="b"
        type="button"
        class="bn-tile"
        :aria-pressed="fBanner === b"
        @click="fBanner = b"
      >
        <span class="bn-prev"><span class="ph-bg" :data-bg="b" /></span>
        <span>{{ t(`profile.bg.${b}`) }}</span>
      </button>
      <button type="button" class="bn-tile" :aria-pressed="fBanner === 'foto'" @click="fBannerImg ? (fBanner = 'foto') : bnFile?.click()">
        <span class="bn-prev">
          <span v-if="fBannerImg" class="ph-bg" data-bg="foto"><img :src="fBannerImg" alt="" /></span>
          <svg v-else viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>
        </span>
        <span>{{ t('profile.bg.photo') }}</span>
      </button>
    </div>
    <p class="dl-t" style="font-size: var(--t-xs)">{{ t('profile.bg.note') }}</p>
    <div class="pf-row">
      <button type="button" class="pf-btn" @click="bnFile?.click()">{{ fBannerImg ? t('profile.bg.photoChange') : t('profile.bg.photo') }}</button>
    </div>
    <input ref="bnFile" type="file" accept="image/*" hidden @change="pickBanner" />
  </PfDialog>

  <AvatarCropModal :visible="cropOpen" :file="cropFile" @update:visible="cropOpen = $event" @confirm="onCrop" />

  <Teleport to="body">
    <div
      v-if="viewer && avatar"
      class="av-view"
      :class="{ on: viewerOn }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('profile.avatar.label')"
      @click="($event.target as Element).closest('img') || closeViewer()"
    >
      <button type="button" class="pf-btn ghost dl-x av-x" :aria-label="t('profile.close')" @click.stop="closeViewer">
        <svg class="pf-ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <figure>
        <img :src="avatar" :alt="t('profile.avatar.of', { name })" />
        <figcaption>
          <b>{{ name }}</b><span v-if="p?.friend_code">#{{ p.friend_code }}</span>
        </figcaption>
      </figure>
    </div>
  </Teleport>
</template>
