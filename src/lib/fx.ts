// Piccoli effetti di carattere, presi da Cardinal (js/fx.js). Tutti spenti con "riduci movimento";
// l'inclinazione solo dove c'è un mouse. Solo transform e opacity.
import type { Directive } from 'vue'

export const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches
const FINE = matchMedia('(hover: hover) and (pointer: fine)')

/* ---------------- Immagine del profilo che si inclina ----------------
   Come una carta olografica: si inclina verso il mouse e un riflesso le scorre sopra. */
const TILT = '.prof-av'
let tilted: HTMLElement | null = null
function tilt(el: HTMLElement, e: PointerEvent) {
  const r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width - 0.5
  const y = (e.clientY - r.top) / r.height - 0.5
  el.classList.add('fx-tilt')
  el.style.transform = `perspective(900px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg)`
  el.style.setProperty('--sx', `${(x * 60).toFixed(1)}%`)
}
function untilt() {
  if (!tilted) return
  tilted.style.transform = ''
  tilted = null
}

/* ---------------- Medaglie ed emblemi che girano ----------------
   Un tocco su un emblema (fuori da link e pulsanti) lo fa girare su se stesso; il numero del livello pulsa. */
const SPIN = '.achv-row .achv-badge, .lv-tiers .achv-badge, .lv-num'
function spin(m: Element) {
  // toccato mentre il blocco sta ancora entrando: l'entrata si chiude subito, così non riparte dopo il giro
  const rv = m.closest<HTMLElement>('[data-rv="in"]')
  if (rv) rv.dataset.rv = 'done'
  m.classList.remove('fx-spin')
  void (m as HTMLElement).offsetWidth
  m.classList.add('fx-spin')
  m.addEventListener('animationend', () => m.classList.remove('fx-spin'), { once: true })
}

export function installFx() {
  if (!MOTION) return
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!FINE.matches || e.pointerType !== 'mouse') return
      const t = (e.target as Element | null)?.closest?.<HTMLElement>(TILT) ?? null
      if (t !== tilted) untilt()
      if (t && !t.closest('.is-editing')) {
        tilted = t
        tilt(t, e)
      }
    },
    { passive: true }
  )
  document.addEventListener('pointerleave', untilt)
  document.addEventListener('click', (e) => {
    const m = (e.target as Element | null)?.closest?.(SPIN)
    if (!m || (m.closest('a, button') && !m.matches('.lv-num'))) return
    spin(m)
  })
}

/* ---------------- Entrata quando un blocco arriva sullo schermo ----------------
   v-reveal mette data-rv="" (nascosto), poi data-rv="in" quando entra nella vista (il CSS fa il resto) e infine "done".
   È un attributo che Vue non tocca, così ridisegnando la pagina il blocco non torna nascosto.
   v-reveal="false" lo salta (per esempio l'intestazione che torna dalla modifica). */
let io: IntersectionObserver | null = null
export const vReveal: Directive<HTMLElement, boolean | undefined> = {
  mounted(el, { value }) {
    if (value === false || !MOTION || !('IntersectionObserver' in window)) return
    el.dataset.rv = ''
    io ??= new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return
          const el = e.target as HTMLElement
          el.dataset.rv = 'in'
          io?.unobserve(el)
          // finita l'entrata (la più lunga, con i ritardi, sta sotto i 2,5 s) l'attributo passa a "done", che non ha
          // animazioni: altrimenti, dopo il giro o la pulsazione al tocco, l'entrata ripartirebbe da capo
          setTimeout(() => (el.dataset.rv = 'done'), 2600)
        }),
      { rootMargin: '0px 0px -6% 0px' }
    )
    io.observe(el)
  },
  beforeUnmount(el) {
    io?.unobserve(el)
  },
}
