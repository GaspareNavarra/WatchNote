<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '../../stores/theme'
import { ACCENT_PRESETS, HEX_RE } from '../../theme/cardinal'
import BackButton from '../../components/BackButton.vue'

const theme = useThemeStore()
const { t } = useI18n({ useScope: 'global' })

const isPreset = computed(() => ACCENT_PRESETS.some((p) => p.hex.toLowerCase() === theme.accent.toLowerCase()))

// Il campo del codice si scrive a mano: si applica solo quando è un colore valido
const hex = ref(theme.accent)
watch(
  () => theme.accent,
  (v) => {
    if (v.toLowerCase() !== hex.value.toLowerCase()) hex.value = v
  },
)
function onHex() {
  let v = hex.value.trim()
  if (!v.startsWith('#')) v = `#${v}`
  if (HEX_RE.test(v)) theme.set('accent', v.toUpperCase())
}
function onHexBlur() {
  hex.value = theme.accent
}

function onPick(e: Event) {
  theme.set('accent', (e.target as HTMLInputElement).value.toUpperCase())
}

// Riempimento colorato dei cursori (--p in percentuale)
const fill = (v: number, min: number, max: number) => ({ '--p': `${((v - min) / (max - min)) * 100}%` })

function onRange(key: 'glass' | 'blur' | 'depth', e: Event) {
  theme.set(key, Number((e.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="page">
    <BackButton :to="{ name: 'settings' }" />
    <h1 class="h-title">{{ t('settings.theme.title') }}</h1>
    <p class="lead">{{ t('settings.theme.lead') }}</p>

    <section class="card glass" aria-labelledby="th-color">
      <h2 id="th-color">{{ t('settings.theme.colorLabel') }}</h2>

      <div class="preview" aria-hidden="true">
        <div class="pv-nav">
          <span class="pv-pill"></span>
          <span class="pv-dot"></span>
          <span class="pv-dot"></span>
          <span class="pv-dot"></span>
        </div>
        <div class="pv-row">
          <span class="pv-chip">{{ t('settings.theme.preview.watching') }}</span>
          <span class="pv-ep mono">{{ t('settings.theme.preview.episode') }} 07 / 12</span>
        </div>
        <div class="pv-bar"><span></span></div>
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
          <i></i>{{ t(`settings.theme.presets.${p.id}`) }}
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
          @blur="onHexBlur"
        />
        <span class="hint">{{ isPreset ? t('settings.theme.pickYourOwn') : t('settings.theme.customColor') }}</span>
      </div>
    </section>

    <section class="card glass" aria-labelledby="th-glass">
      <h2 id="th-glass">{{ t('settings.theme.glassLabel') }}</h2>
      <div class="slider">
        <label for="s-glass">{{ t('settings.theme.glassOpacity') }}</label>
        <output class="mono" for="s-glass">{{ Math.round(theme.glass * 100) }}%</output>
        <input
          id="s-glass"
          type="range"
          min="0.1"
          max="0.95"
          step="0.05"
          :value="theme.glass"
          :style="fill(theme.glass, 0.1, 0.95)"
          @input="onRange('glass', $event)"
        />
      </div>
      <div class="slider">
        <label for="s-blur">{{ t('settings.theme.glassBlur') }}</label>
        <output class="mono" for="s-blur">{{ theme.blur }} px</output>
        <input
          id="s-blur"
          type="range"
          min="0"
          max="40"
          step="1"
          :value="theme.blur"
          :style="fill(theme.blur, 0, 40)"
          @input="onRange('blur', $event)"
        />
      </div>
    </section>

    <section class="card glass" aria-labelledby="th-atmo">
      <h2 id="th-atmo">{{ t('settings.theme.atmosphereLabel') }}</h2>
      <div class="slider">
        <label for="s-depth">{{ t('settings.theme.depth') }}</label>
        <output class="mono" for="s-depth">{{ Math.round(theme.depth * 100) }}%</output>
        <input
          id="s-depth"
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="theme.depth"
          :style="fill(theme.depth, 0, 1)"
          @input="onRange('depth', $event)"
        />
      </div>
      <label class="c-switch">
        <span>{{ t('settings.theme.scan') }}<small>{{ t('settings.theme.scanHint') }}</small></span>
        <input type="checkbox" :checked="theme.scan" @change="theme.set('scan', ($event.target as HTMLInputElement).checked)" />
      </label>
    </section>

    <button type="button" class="reset" @click="theme.reset()">{{ t('settings.theme.reset') }}</button>
  </div>
</template>

<style scoped>
.page {
  max-width: 560px;
  margin: 0 auto;
  padding: calc(1.25rem + env(safe-area-inset-top)) 1.25rem 1.25rem;
}

.h-title {
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.05;
  margin: 0;
}

.lead {
  margin: 8px 0 22px;
  color: var(--dim);
  font-size: .875rem;
}

.card {
  display: grid;
  gap: 16px;
  padding: 20px;
  margin-bottom: 16px;
}

.card h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
}

/* ---------- Anteprima ---------- */
.preview {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--edge-soft);
  border-radius: 6px;
  background: rgba(10, 11, 26, .35);
}

.pv-nav {
  justify-self: center;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 4px 14px 4px 4px;
  border: 1px solid var(--edge);
  border-radius: 999px;
}

.pv-pill {
  width: 54px;
  height: 22px;
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 14px var(--glow);
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.pv-dot {
  width: 18px;
  height: 4px;
  border-radius: 2px;
  background: var(--dim);
  opacity: .6;
}

.pv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pv-chip {
  padding: 3px 10px;
  border: 1px solid var(--accent);
  border-radius: 999px;
  color: var(--accent);
  font-size: .78rem;
  font-weight: 600;
}

.pv-ep {
  font-size: .78rem;
  color: var(--dim);
}

.pv-bar {
  height: 4px;
  border-radius: 2px;
  background: rgba(231, 229, 247, .1);
  overflow: hidden;
}

.pv-bar span {
  display: block;
  width: 58%;
  height: 100%;
  background: var(--accent);
  box-shadow: 0 0 10px var(--glow);
}

/* ---------- Colori ---------- */
.swatches {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.sw {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 8px 6px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  font-size: .78rem;
  color: var(--dim);
  touch-action: manipulation;
}

.sw i {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--sw);
  box-shadow: 0 0 16px color-mix(in srgb, var(--sw) 50%, transparent);
}

.sw[aria-pressed='true'] {
  border-color: var(--edge);
  color: var(--ink);
  background: rgba(231, 229, 247, .04);
}

.sw[aria-pressed='true'] i {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}

.custom-color {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.custom-color input[type='color'] {
  width: 46px;
  height: 42px;
  padding: 3px;
  border: 1px solid var(--edge-soft);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}

.custom-color .c-field {
  width: 110px;
  text-transform: uppercase;
}

.hint {
  color: var(--dim);
  font-size: .875rem;
}

/* ---------- Cursori ---------- */
.slider {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 16px;
  align-items: center;
}

.slider label {
  font-weight: 500;
}

.slider output {
  font-size: .875rem;
  font-weight: 500;
  color: var(--accent);
}

.slider input {
  grid-column: 1 / -1;
}

.reset {
  display: block;
  margin: 8px auto 0;
  padding: 10px 14px;
  background: transparent;
  border: 0;
  border-radius: 4px;
  color: var(--dim);
  font-size: .875rem;
  cursor: pointer;
}

.reset:hover {
  color: var(--ink);
  background: rgba(231, 229, 247, .05);
}

@media (min-width: 480px) {
  .swatches {
    grid-template-columns: repeat(6, 1fr);
  }
}

/* su computer la pagina prende tutta la larghezza */
@media (min-width: 861px) {
  .page {
    max-width: none;
    padding-inline: var(--page-x);
  }
  /* colore a sinistra, vetro e atmosfera a destra */
  .page {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    column-gap: 20px;
    align-items: start;
  }
  .page > * {
    grid-column: 1 / -1;
  }
  .page > .card:nth-of-type(1) {
    grid-column: 1;
    grid-row: span 2;
  }
  .page > .card:nth-of-type(2),
  .page > .card:nth-of-type(3) {
    grid-column: 2;
  }
  .page > .reset {
    justify-self: start;
  }
}
</style>
