// Tema "Cardinal": lo stesso linguaggio visivo dell'app Cardinal (fondo indaco, testo ghiaccio,
// vetro regolabile, accento di sistema a scelta). È l'unico tema di WatchNote: si cambia solo il colore.
import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'
import type { PaletteDesignToken } from '@primeuix/themes/types'

export const VOID = '#0A0B1A'
export const INK = '#E7E5F7'
export const DEFAULT_ACCENT = '#9D8CFF'

export const ACCENT_PRESETS = [
  { id: 'nebula', hex: '#9D8CFF' },
  { id: 'sistema', hex: '#5CE1E6' },
  { id: 'allarme', hex: '#FF5C7A' },
  { id: 'fosforo', hex: '#7CFFA0' },
  { id: 'ambra', hex: '#FFB547' },
  { id: 'ghiaccio', hex: '#DDE3FF' },
] as const

export const HEX_RE = /^#[0-9a-f]{6}$/i

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a: string, b: string, t: number): string {
  const x = rgb(a)
  const y = rgb(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

/** Luminanza relativa (0 nero, 1 bianco): decide se sopra l'accento va testo scuro o chiaro. */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function onAccent(hex: string): string {
  return luminance(hex) > 0.28 ? VOID : '#F4F3FF'
}

/** Scala 50-950 con l'accento esatto al 400 (il colore primario del tema scuro di PrimeVue). */
export function paletteFrom(hex: string): PaletteDesignToken {
  return {
    50: mix(hex, '#ffffff', 0.86),
    100: mix(hex, '#ffffff', 0.72),
    200: mix(hex, '#ffffff', 0.5),
    300: mix(hex, '#ffffff', 0.25),
    400: hex,
    500: mix(hex, VOID, 0.15),
    600: mix(hex, VOID, 0.3),
    700: mix(hex, VOID, 0.45),
    800: mix(hex, VOID, 0.6),
    900: mix(hex, VOID, 0.72),
    950: mix(hex, VOID, 0.84),
  }
}

// Superfici: dalla "notte d'archivio" di Cardinal (950 = fondo, 50 = testo ghiaccio)
const SURFACE = {
  0: '#ffffff',
  50: INK,
  100: '#D3D1EA',
  200: '#B6B4D3',
  300: '#9896B8',
  400: '#7B79A2',
  500: '#55547C',
  600: '#3B3B62',
  700: '#2A2B4C',
  800: '#1C1E3A',
  900: '#12142A',
  950: VOID,
}

export const CardinalPreset = definePreset(Aura, {
  primitive: {
    borderRadius: { none: '0', xs: '2px', sm: '3px', md: '4px', lg: '6px', xl: '8px' },
  },
  semantic: {
    primary: paletteFrom(DEFAULT_ACCENT),
    focusRing: { width: '2px', style: 'solid', color: '{primary.color}', offset: '2px', shadow: 'none' },
    colorScheme: {
      dark: {
        surface: SURFACE,
        primary: {
          color: '{primary.400}',
          contrastColor: 'var(--on-accent)',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
        highlight: {
          background: 'color-mix(in srgb, {primary.400}, transparent 84%)',
          focusBackground: 'color-mix(in srgb, {primary.400}, transparent 76%)',
          color: INK,
          focusColor: INK,
        },
        mask: { background: 'rgba(5, 6, 16, 0.7)', color: '{surface.200}' },
        formField: {
          background: 'rgba(10, 11, 26, 0.45)',
          disabledBackground: '{surface.800}',
          filledBackground: 'rgba(10, 11, 26, 0.45)',
          filledHoverBackground: 'rgba(10, 11, 26, 0.45)',
          filledFocusBackground: 'rgba(10, 11, 26, 0.45)',
          borderColor: 'rgba(231, 229, 247, 0.1)',
          hoverBorderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
          focusBorderColor: '{primary.color}',
          invalidBorderColor: '#FF6B8B',
          color: INK,
          disabledColor: '{surface.400}',
          placeholderColor: '{surface.400}',
          invalidPlaceholderColor: '#FF6B8B',
          floatLabelColor: '{surface.400}',
          floatLabelFocusColor: '{primary.color}',
          floatLabelActiveColor: '{surface.400}',
          iconColor: '{surface.300}',
          shadow: 'none',
        },
        text: {
          color: INK,
          hoverColor: '#ffffff',
          mutedColor: '{surface.300}',
          hoverMutedColor: '{surface.200}',
        },
        content: {
          background: '{surface.900}',
          hoverBackground: '{surface.800}',
          borderColor: 'color-mix(in srgb, var(--accent) 24%, transparent)',
          color: '{text.color}',
          hoverColor: '{text.hover.color}',
        },
        overlay: {
          select: { background: '{surface.900}', borderColor: 'color-mix(in srgb, var(--accent) 24%, transparent)', color: '{text.color}' },
          popover: { background: '{surface.900}', borderColor: 'color-mix(in srgb, var(--accent) 24%, transparent)', color: '{text.color}' },
          modal: { background: '{surface.900}', borderColor: 'color-mix(in srgb, var(--accent) 24%, transparent)', color: '{text.color}' },
        },
      },
    },
  },
})
