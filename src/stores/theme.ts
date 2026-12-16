import { defineStore } from 'pinia'
import { updatePrimaryPalette } from '@primeuix/themes'
import { DEFAULT_ACCENT, HEX_RE, onAccent, paletteFrom } from '../theme/cardinal'
import { NSFW_RED, useNsfwStore } from './nsfw'

// Un solo tema, quello in stile Cardinal: si regolano colore di sistema, vetro e atmosfera.
const STORAGE_KEY = 'watchnote-look'
const OLD_KEY = 'watchnote-theme'

export interface Look {
  accent: string
  glass: number // opacità dei pannelli 0.1-0.95
  blur: number // sfocatura del vetro in px
  depth: number // intensità dello sfondo 0-1
  scan: boolean // linee di scansione
}

export const LOOK_DEFAULTS: Look = { accent: DEFAULT_ACCENT, glass: 0.5, blur: 16, depth: 0.6, scan: true }

// Dai vecchi temi (verde, ciano, nebula) al colore più vicino della nuova tavolozza
const OLD_VARIANTS: Record<string, string> = { primary: '#7CFFA0', secondary: '#5CE1E6', nebula: DEFAULT_ACCENT }

let paletteOf = '' // colore per cui PrimeVue ha già la scala: rigenerarla costa

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback

function loadInitial(): Look {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const p = JSON.parse(raw)
      return {
        accent: typeof p.accent === 'string' && HEX_RE.test(p.accent) ? p.accent : LOOK_DEFAULTS.accent,
        glass: clamp(p.glass, 0.1, 0.95, LOOK_DEFAULTS.glass),
        blur: clamp(p.blur, 0, 40, LOOK_DEFAULTS.blur),
        depth: clamp(p.depth, 0, 1, LOOK_DEFAULTS.depth),
        scan: typeof p.scan === 'boolean' ? p.scan : LOOK_DEFAULTS.scan,
      }
    }
    const old = localStorage.getItem(OLD_KEY)
    if (old) {
      const accent = OLD_VARIANTS[JSON.parse(old)?.variant]
      localStorage.removeItem(OLD_KEY)
      if (accent) return { ...LOOK_DEFAULTS, accent }
    }
  } catch {
    // ignore malformed storage
  }
  return { ...LOOK_DEFAULTS }
}

export const useThemeStore = defineStore('theme', {
  state: (): Look => loadInitial(),
  actions: {
    set<K extends keyof Look>(key: K, value: Look[K]) {
      if (key === 'accent' && !HEX_RE.test(value as string)) return
      this[key] = value as never
      this.apply()
    },
    reset() {
      Object.assign(this, LOOK_DEFAULTS)
      this.apply()
    },
    apply() {
      const root = document.documentElement
      const s = root.style
      root.classList.add('dark-mode')
      // in modalità +18 il colore è il rosso del divieto; il tuo resta salvato e torna uscendo
      const accent = useNsfwStore().on ? NSFW_RED : this.accent
      s.setProperty('--accent', accent)
      s.setProperty('--on-accent', onAccent(accent))
      s.setProperty('--glass-a', String(this.glass))
      s.setProperty('--blur', `${this.blur}px`)
      s.setProperty('--depth', String(this.depth))
      root.classList.toggle('scan', this.scan)
      if (paletteOf !== accent) {
        updatePrimaryPalette(paletteFrom(accent))
        paletteOf = accent
      }
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ accent: this.accent, glass: this.glass, blur: this.blur, depth: this.depth, scan: this.scan }),
        )
      } catch {
        // ignore unavailable storage
      }
    },
  },
})
