<script setup lang="ts">
// Personalizza: colore di sistema, vetro e atmosfera (prima era la pagina Tema). Si applica subito.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '../../stores/theme'
import { ACCENT_PRESETS, HEX_RE } from '../../theme/cardinal'

const theme = useThemeStore()
const { t } = useI18n({ useScope: 'global' })

const isPreset = computed(() => ACCENT_PRESETS.some((p) => p.hex.toLowerCase() === theme.accent.toLowerCase()))

// il codice si scrive a mano: si applica solo quando è un colore valido
const hex = ref(theme.accent)
watch(
  () => theme.accent,
  (v) => {
    if (v.toLowerCase() !== hex.value.toLowerCase()) hex.value = v
  }
)
function onHex() {
  let v = hex.value.trim()
  if (!v.startsWith('#')) v = `#${v}`
  if (HEX_RE.test(v)) theme.set('accent', v.toUpperCase())
}
const onPick = (e: Event) => theme.set('accent', (e.target as HTMLInputElement).value.toUpperCase())

// riempimento colorato dei cursori (--p in percentuale)
const fill = (v: number, min: number, max: number) => ({ '--p': `${((v - min) / (max - min)) * 100}%` })
const onRange = (key: 'glass' | 'blur' | 'depth', e: Event) => theme.set(key, Number((e.target as HTMLInputElement).value))
</script>

<template>
  <div class="sys-grid">
    <div class="sys-card glass">
      <h3>{{ t('settings.theme.colorLabel') }}</h3>
      <div class="look-preview" aria-hidden="true">
        <div class="pv-nav"><span class="pv-pill" /><span class="pv-dot" /><span class="pv-dot" /><span class="pv-dot" /></div>
        <div class="pv-row">
          <span class="pv-chip">{{ t('settings.theme.preview.watching') }}</span>
          <span class="pv-ep mono">{{ t('settings.theme.preview.episode') }} 07 / 12</span>
        </div>
        <div class="pv-bar"><span /></div>
      </div>
      <div class="swatches">
        <button
          v-for="p in ACCENT_PRESETS"
          :key="p.id"
          type="button"
          class="sw"
          :style="{ '--sw': p.hex }"
          :aria-pressed="p.hex.toLowerCase() === theme.accent.toLowerCase()"
          @click="theme.set('accent', p.hex)"
        >
          <i />{{ t(`settings.theme.presets.${p.id}`) }}
        </button>
      </div>
      <div class="custom-color">
        <input type="color" :value="theme.accent" :aria-label="t('settings.theme.pickAria')" @input="onPick" />
        <input
          v-model="hex"
          class="c-field mono"
          maxlength="7"
          spellcheck="false"
          autocomplete="off"
          :aria-label="t('settings.theme.hexAria')"
          @input="onHex"
          @blur="hex = theme.accent"
        />
        <span class="sys-hint">{{ isPreset ? t('settings.theme.pickYourOwn') : t('settings.theme.customColor') }}</span>
      </div>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.theme.glassLabel') }}</h3>
      <div class="slider">
        <label for="s-glass">{{ t('settings.theme.glassOpacity') }}</label>
        <output class="mono" for="s-glass">{{ Math.round(theme.glass * 100) }}%</output>
        <input id="s-glass" type="range" min="0.1" max="0.95" step="0.05" :value="theme.glass" :style="fill(theme.glass, 0.1, 0.95)" @input="onRange('glass', $event)" />
      </div>
      <div class="slider">
        <label for="s-blur">{{ t('settings.theme.glassBlur') }}</label>
        <output class="mono" for="s-blur">{{ theme.blur }} px</output>
        <input id="s-blur" type="range" min="0" max="40" step="1" :value="theme.blur" :style="fill(theme.blur, 0, 40)" @input="onRange('blur', $event)" />
      </div>
    </div>

    <div class="sys-card glass">
      <h3>{{ t('settings.theme.atmosphereLabel') }}</h3>
      <div class="slider">
        <label for="s-depth">{{ t('settings.theme.depth') }}</label>
        <output class="mono" for="s-depth">{{ Math.round(theme.depth * 100) }}%</output>
        <input id="s-depth" type="range" min="0" max="1" step="0.05" :value="theme.depth" :style="fill(theme.depth, 0, 1)" @input="onRange('depth', $event)" />
      </div>
      <label class="c-switch">
        <span>{{ t('settings.theme.scan') }}<small>{{ t('settings.theme.scanHint') }}</small></span>
        <input type="checkbox" :checked="theme.scan" @change="theme.set('scan', ($event.target as HTMLInputElement).checked)" />
      </label>
      <div class="pf-row"><button type="button" class="pf-btn ghost look-reset" @click="theme.reset()">{{ t('settings.theme.reset') }}</button></div>
    </div>
  </div>
</template>
