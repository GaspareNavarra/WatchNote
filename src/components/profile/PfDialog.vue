<script setup lang="ts">
// Pannello in vetro come in Cardinal (softDialog): entra e esce in dissolvenza, si chiude con Esc,
// con la X o toccando fuori (solo se anche la pressione è partita fuori).
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ open: boolean; title: string; wide?: boolean; cls?: string }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()
const { t } = useI18n({ useScope: 'global' })
const dlg = ref<HTMLDialogElement>()
const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
let closing = false
let from: Element | null = null

watch(
  () => props.open,
  async (v) => {
    await nextTick()
    const d = dlg.value
    if (!d) return
    if (v && !d.open) {
      from = document.activeElement
      d.showModal()
    } else if (!v && d.open) close()
  },
  { immediate: true }
)

function close() {
  const d = dlg.value
  if (!d || closing || !d.open) return
  const done = () => {
    d.close()
    d.classList.remove('closing')
    closing = false
    if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true })
  }
  if (props.open) emit('update:open', false)
  if (!motion) return done()
  closing = true
  d.classList.add('closing')
  setTimeout(done, 280)
}

let downOut = false
const onDown = (e: PointerEvent) => (downOut = e.target === dlg.value)
const onClick = (e: MouseEvent) => {
  if (downOut && e.target === dlg.value) close()
  downOut = false
}
onBeforeUnmount(() => dlg.value?.open && dlg.value.close())
defineExpose({ close })
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dlg"
      class="pf-dlg"
      :class="[{ wide }, cls]"
      :aria-label="title"
      @cancel.prevent="close"
      @pointerdown="onDown"
      @click="onClick"
    >
      <div class="dl-in glass">
        <div class="dl-head">
          <h2>{{ title }}</h2>
          <button type="button" class="pf-btn ghost dl-x" autofocus :aria-label="t('profile.close')" @click="close">
            <svg class="pf-ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <slot :close="close" />
      </div>
    </dialog>
  </Teleport>
</template>
