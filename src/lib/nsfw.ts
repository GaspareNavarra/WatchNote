// Modalità +18: gli effetti, presi da Cardinal (js/nsfw.js e js/fx.js).
// Solo transform, opacity e background-position; con "riduci movimento" cambia solo il colore.
import type { Directive } from 'vue'
import { MOTION } from './fx'

/* ---------------- Cambio morbido ----------------
   Il contenuto della pagina (barra e testata restano ferme) va in dissolvenza, cambia, e torna. */
let swapSeq = 0
export async function softSwap(run: () => void) {
  const main = document.querySelector<HTMLElement>('#app-shell > main')
  if (!MOTION || !main) return run()
  const seq = ++swapSeq
  await main.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {})
  if (seq !== swapSeq) return
  run()
  // si aspetta che Vue abbia ridisegnato prima di farla tornare
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  main.getAnimations().forEach((a) => a.cancel())
  main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })
}

/* ---------------- Allarme ----------------
   Lo sfondo si accende di rosso come un'insegna al neon: tre impulsi lenti, poi si spegne piano (4,4 s, dietro a tutto). */
export function alarm() {
  const bd = document.querySelector<HTMLElement>('.backdrop')
  if (!MOTION || !bd) return
  bd.querySelector('.bd-alarm')?.remove()
  const el = document.createElement('div')
  el.className = 'bd-alarm'
  bd.classList.remove('alarming')
  void bd.offsetWidth
  bd.classList.add('alarming')
  bd.append(el)
  el.addEventListener('animationend', () => {
    el.remove()
    bd.classList.remove('alarming')
  })
}

/* ---------------- Il divieto ----------------
   Entrando, al centro dello schermo compare un cartello rosso con "+18" e il resto va in ombra; dopo un attimo il
   cartello si rimpicciolisce e vola sul mini divieto della testata, l'ombra sparisce e l'app torna usabile.
   Un tocco sull'ombra lo manda via subito. */
const visibleExit = () =>
  [...document.querySelectorAll<HTMLElement>('[data-nsfw-exit]')].find((b) => b.offsetParent !== null) ?? null

export function stamp() {
  if (!MOTION) return
  document.querySelector('.n18-stamp')?.remove()
  const ov = document.createElement('div')
  ov.className = 'n18-stamp'
  ov.setAttribute('aria-hidden', 'true')
  ov.innerHTML = '<div class="n18-shade"></div><div class="n18-sign"><span>+18</span></div>'
  document.body.append(ov)
  const shade = ov.firstElementChild as HTMLElement
  const sign = ov.lastElementChild as HTMLElement
  shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out', fill: 'forwards' })
  sign.animate(
    [
      { opacity: 0, transform: 'scale(1.7)' },
      { opacity: 1, transform: 'scale(.94)', offset: 0.7 },
      { opacity: 1, transform: 'scale(1)' },
    ],
    { duration: 560, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' }
  )
  let gone = false
  const away = () => {
    if (gone || !ov.isConnected) return
    gone = true
    clearTimeout(timer)
    ov.style.pointerEvents = 'none'
    // il mini divieto c'è già (la modalità è cambiata durante il cartello): si misura adesso
    const b = visibleExit()
    const mini = b?.querySelector('.n18-sign')
    const r = sign.getBoundingClientRect()
    let to = 'translateY(-30vh) scale(.1)'
    if (b && mini) {
      const t = mini.getBoundingClientRect()
      const dx = t.left + t.width / 2 - (r.left + r.width / 2)
      const dy = t.top + t.height / 2 - (r.top + r.height / 2)
      to = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(t.height / r.height).toFixed(3)})`
      b.style.opacity = '0'
    }
    shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'ease-in-out', fill: 'forwards' })
    sign
      .animate([{ opacity: 1, transform: 'none' }, { opacity: mini ? 1 : 0, transform: to }], {
        duration: 720,
        easing: 'cubic-bezier(.6, 0, .2, 1)',
        fill: 'forwards',
      })
      .finished.catch(() => {})
      .then(() => {
        ov.remove()
        document.querySelectorAll<HTMLElement>('[data-nsfw-exit]').forEach((x) => (x.style.opacity = ''))
        if (!mini || !b) return
        b.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' })
      })
  }
  const timer = setTimeout(away, 1500)
  ov.addEventListener('pointerdown', away)
}

/* ---------------- Il logo ----------------
   v-nsfw-logo="{ on: () => boolean, color: () => string, fire: () => void }" sul logo:
   - un tocco breve lo fa tremolare per un attimo, come un segnale disturbato;
   - tenendolo premuto 1,5 s la scritta (.wave-word dentro il logo) si riempie dal basso con un'onda
     (rossa per entrare, del tuo colore per uscire), poi parte fire(). Spostando il dito di più di qualche pixel si annulla. */
export interface LogoOpts {
  enabled: () => boolean
  color: () => string
  fire: () => void
}

// un'onda (cresta in alto, pieno sotto) del colore dato, da ripetere in orizzontale dentro la scritta
const waveImage = (color: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 90' preserveAspectRatio='none'><path d='M0 8 Q7 0 14 8 T28 8 V90 H0Z' fill='${color}'/></svg>`
  )}")`

const HOLD = 1500

type LogoEl = HTMLElement & { __nsfw?: { opts: LogoOpts; off: () => void } }

export const vNsfwLogo: Directive<LogoEl, LogoOpts> = {
  mounted(a, { value }) {
    a.__nsfw = { opts: value, off: () => {} }
    const word = a.querySelector<HTMLElement>('.wave-word')
    let timer = 0
    let fired = false
    let x0 = 0
    let y0 = 0
    let wave: Animation | null = null
    let REST = '0px 1em, 0px 0px'
    // sul telefono iPhone "solleva" i link tenuti premuti: durante la pressione il logo non è un link
    const href = a.getAttribute('href')
    const relink = () => {
      if (href && !a.hasAttribute('href')) a.setAttribute('href', href)
    }
    // posizioni in px misurate sulla scritta: a riposo l'onda sta sotto il testo, piena quando la cresta è sopra
    const pos = () => {
      const fs = parseFloat(getComputedStyle(word!).fontSize) || 20
      const h = word!.offsetHeight || fs * 1.5
      return { REST: `0px ${h}px, 0px 0px`, FULL: `64px ${-Math.round(fs * 0.6)}px, 0px 0px` }
    }
    // l'onda torna giù da dove è arrivata
    const down = (delay = 0) => {
      if (!wave || !word) return
      const from = getComputedStyle(word).backgroundPosition
      wave.cancel()
      wave = word.animate([{ backgroundPosition: from }, { backgroundPosition: REST }], {
        duration: 350,
        delay,
        easing: 'ease-out',
        fill: 'backwards',
      })
      const w = wave
      w.finished.then(
        () => {
          if (wave === w) wave = null
        },
        () => {}
      )
    }
    const stop = () => {
      relink()
      if (!timer) return
      clearTimeout(timer)
      timer = 0
      down()
    }
    const onDown = (e: PointerEvent) => {
      const o = a.__nsfw!.opts
      if (!o.enabled() || e.button > 0 || !word) return
      fired = false
      x0 = e.clientX
      y0 = e.clientY
      a.style.setProperty('--wave', waveImage(o.color()))
      if (e.pointerType !== 'mouse') a.removeAttribute('href')
      wave?.cancel()
      const P = pos()
      REST = P.REST
      wave = word.animate([{ backgroundPosition: P.REST }, { backgroundPosition: P.FULL }], {
        duration: HOLD,
        easing: 'linear',
        fill: 'forwards',
      })
      // piena fino in cima per un attimo, poi torna giù
      timer = window.setTimeout(() => {
        timer = 0
        fired = true
        down(450)
        navigator.vibrate?.(60)
        a.__nsfw!.opts.fire()
      }, HOLD)
    }
    const onMove = (e: PointerEvent) => {
      if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) stop()
    }
    // dopo la pressione lunga il logo non porta alla Home; un tocco breve lo fa tremolare.
    // In cattura: parte prima del clic del RouterLink, che non naviga se il clic è già annullato
    const onClick = (e: MouseEvent) => {
      if (fired) {
        e.preventDefault()
        fired = false
        return
      }
      if (!MOTION) return
      a.classList.remove('fx-glitch')
      void a.offsetWidth
      a.classList.add('fx-glitch')
      setTimeout(() => a.classList.remove('fx-glitch'), 520)
    }
    const onMenu = (e: Event) => {
      if (a.__nsfw!.opts.enabled()) e.preventDefault()
    }
    a.addEventListener('pointerdown', onDown)
    a.addEventListener('pointerup', stop)
    a.addEventListener('pointercancel', stop)
    a.addEventListener('click', onClick, true)
    a.addEventListener('contextmenu', onMenu)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('pointerup', stop)
    a.__nsfw.off = () => {
      clearTimeout(timer)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', stop)
    }
  },
  updated(a, { value }) {
    if (a.__nsfw) a.__nsfw.opts = value
  },
  unmounted(a) {
    a.__nsfw?.off()
  },
}
