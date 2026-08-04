<script setup lang="ts">
import type { PropType } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useI18n } from 'vue-i18n'

// Declared as a runtime prop (rather than the `defineProps<{ to?: ... }>()` type-only
// macro) so `required: false` is unambiguous — that macro's optionality inference can
// be unreliable for complex external union types like RouteLocationRaw.
const props = defineProps({
  // Omit `to` to go back to wherever the user actually came from (browser/router
  // history) instead of a fixed destination — useful for pages reachable from
  // more than one place, like the profile (from Home or from Settings).
  to: {
    type: [String, Object] as PropType<RouteLocationRaw>,
    required: false,
    default: undefined,
  },
})

const router = useRouter()
const { t } = useI18n({ useScope: 'global' })

function goBack() {
  if (window.history.state?.back) {
    router.back()
  } else {
    router.push({ name: 'home' })
  }
}
</script>

<template>
  <RouterLink v-if="to" :to="to" class="back-btn" :aria-label="t('common.back')">
    <i class="pi pi-arrow-left"></i>
  </RouterLink>
  <button v-else type="button" class="back-btn" :aria-label="t('common.back')" @click="goBack">
    <i class="pi pi-arrow-left"></i>
  </button>
</template>

<style scoped>
.back-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--hairline-border);
  border-radius: 13px;
  background: var(--surface-chip);
  color: var(--text-primary);
  font-size: 18px;
  text-decoration: none;
  margin-bottom: 1rem;
  transition: background-color 0.15s ease;
}

.back-btn:hover {
  background: color-mix(in srgb, var(--p-primary-color) 12%, transparent);
}

.back-btn:active {
  background: color-mix(in srgb, var(--p-primary-color) 20%, transparent);
}
</style>
