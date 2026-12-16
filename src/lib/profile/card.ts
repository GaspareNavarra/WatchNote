// WatchNote: la card di un riepilogo (1080 × 1920, il formato delle storie dei social), disegnata su canvas
// col colore di sistema e i caratteri dell'app, come in Cardinal. Si condivide come file dove il browser lo
// permette (telefono), altrimenti si scarica.
import type { Edition, WrappedData } from './wrapped'

type T = (key: string, ...args: any[]) => string
const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
const INK = '#E7E5F7'
const DIM = '#A9A6C8'

/** il colore di sistema come #rrggbb (serve per aggiungere la trasparenza in coda) */
function accentHex() {
  const raw = css('--accent') || '#9D8CFF'
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw
  const cv = document.createElement('canvas').getContext('2d')!
  cv.fillStyle = raw
  return /^#[0-9a-f]{6}$/i.test(cv.fillStyle) ? cv.fillStyle : '#9D8CFF'
}

function base(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const accent = accentHex()
  ctx.fillStyle = '#0A0B1A'
  ctx.fillRect(0, 0, W, H)
  const g = ctx.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H * 0.36, W * 0.8)
  g.addColorStop(0, accent + '55')
  g.addColorStop(1, '#0A0B1A00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // righe di scansione e pavimento a griglia, come lo sfondo dell'app
  ctx.fillStyle = 'rgba(255,255,255,.025)'
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1)
  ctx.strokeStyle = accent + '22'
  ctx.lineWidth = 1
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath()
    ctx.moveTo(W / 2 + i * 30, H * 0.78)
    ctx.lineTo(W / 2 + i * 160, H)
    ctx.stroke()
  }
  for (let k = 0; k < 6; k++) {
    const y = H * 0.78 + k * k * 9
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  // angoli olografici
  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  const c = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * 46)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * 46, y)
    ctx.stroke()
  }
  c(48, 48, 1, 1)
  c(W - 48, 48, -1, 1)
  c(48, H - 48, 1, -1)
  c(W - 48, H - 48, -1, -1)
  ctx.fillStyle = INK
  ctx.font = '500 34px "Chakra Petch", sans-serif'
  ctx.textAlign = 'center'
  ;(ctx as any).letterSpacing = '10px'
  ctx.fillText('WATCHNOTE', W / 2, H - 92)
  ;(ctx as any).letterSpacing = '0px'
  return accent
}

// locandina per il canvas: serve il permesso CORS (TMDB e AniList lo danno); se non arriva, un riquadro colorato
function loadImg(url: string | null): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    if (!url) return res(null)
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.decoding = 'async'
    const tm = setTimeout(() => res(null), 5000)
    im.onload = () => {
      clearTimeout(tm)
      res(im)
    }
    im.onerror = () => {
      clearTimeout(tm)
      res(null)
    }
    im.src = url.startsWith('data:') ? url : url + (url.includes('?') ? '&' : '?') + 'cv=1'
  })
}
function coverAt(ctx: CanvasRenderingContext2D, im: HTMLImageElement | null, x: number, y: number, w: number, h: number, accent: string) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 8)
  ctx.clip()
  if (im) {
    const k = Math.max(w / im.width, h / im.height)
    const iw = im.width * k
    const ih = im.height * k
    ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
  } else {
    ctx.fillStyle = accent + '88'
    ctx.fillRect(x, y, w, h)
  }
  ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,.18)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 8)
  ctx.stroke()
}
// testo su una riga, accorciato con … se non ci sta
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  let s = String(text)
  if (ctx.measureText(s).width <= maxW) return s
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1)
  return s.trimEnd() + '…'
}

/** la card di un riepilogo: titolo, i 5 titoli del periodo con le locandine, quattro numeri, il tipo di spettatore */
export async function storyCard(e: Edition, d: WrappedData, t: T) {
  await document.fonts?.ready
  const W = 1080
  const H = 1920
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = cv.getContext('2d')!
  const accent = base(ctx, W, H)
  const imgs = await Promise.all(d.top.slice(0, 5).map((c) => loadImg(c.thumb)))
  const mine = t(e.kind === 'anno' ? 'profile.wr.mineAnno' : 'profile.wr.mineEstate', { Y: e.Y })
  const period = t(e.kind === 'anno' ? 'profile.wr.periodAnno' : 'profile.wr.periodEstate', { Y: e.Y })
  ctx.textAlign = 'center'
  ctx.fillStyle = accent
  ctx.font = '500 38px "Chakra Petch", sans-serif'
  ctx.fillText(fit(ctx, d.who, W - 240), W / 2, 170)
  ctx.fillStyle = INK
  let fs = 112
  do {
    ctx.font = `600 ${fs}px "Chakra Petch", sans-serif`
    fs -= 4
  } while (fs > 60 && ctx.measureText(mine).width > W - 160)
  ctx.fillText(mine, W / 2, 290)
  ctx.fillStyle = DIM
  ctx.font = '400 34px "Chakra Petch", sans-serif'
  ctx.fillText(period, W / 2, 356)
  let y = 450
  ctx.textAlign = 'left'
  if (d.top.length) {
    ctx.fillStyle = accent
    ctx.font = '500 34px "Chakra Petch", sans-serif'
    ctx.fillText(t('profile.wr.card.top'), 110, y)
    y += 34
    d.top.slice(0, 5).forEach((c, i) => {
      const top = y + i * 130
      ctx.fillStyle = i ? DIM : accent
      ctx.font = '600 50px "JetBrains Mono", monospace'
      ctx.fillText(String(i + 1), 110, top + 80)
      coverAt(ctx, imgs[i], 180, top + 6, 78, 117, accent)
      ctx.fillStyle = INK
      ctx.font = '600 44px "Chakra Petch", sans-serif'
      ctx.fillText(fit(ctx, c.title, W - 290 - 110), 290, top + 60)
      ctx.fillStyle = DIM
      ctx.font = '400 30px "Chakra Petch", sans-serif'
      ctx.fillText(c.type === 'movie' ? t('profile.wr.slide.topMovie', c.m) : t('profile.wr.slide.topEps', c.e), 290, top + 104)
    })
    y += Math.min(5, d.top.length) * 130 + 30
  }
  const nums: [number, string][] = [
    [d.eps, t('profile.wr.card.eps')],
    [d.movies, t('profile.wr.card.movies')],
    [d.fresh, t('profile.wr.card.fresh')],
    [d.streak, t('profile.wr.card.streak')],
  ]
  const bw = (W - 220 - 24) / 2
  const bh = 150
  nums.forEach(([n, l], k) => {
    const x = 110 + (k % 2) * (bw + 24)
    const by = y + Math.floor(k / 2) * (bh + 24)
    ctx.fillStyle = 'rgba(231,229,247,.05)'
    ctx.strokeStyle = accent + '55'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, by, bw, bh, 14)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.font = '600 76px "JetBrains Mono", monospace'
    ctx.fillText(String(n), x + 34, by + 82)
    ctx.fillStyle = DIM
    ctx.font = '400 30px "Chakra Petch", sans-serif'
    ctx.fillText(l, x + 34, by + 124)
  })
  y += 2 * bh + 24 + 80
  ctx.textAlign = 'center'
  ctx.fillStyle = accent
  ctx.font = '500 34px "Chakra Petch", sans-serif'
  ctx.fillText(t('profile.wr.card.persona'), W / 2, y + 10)
  ctx.fillStyle = INK
  ctx.font = '600 84px "Chakra Petch", sans-serif'
  ctx.shadowColor = accent
  ctx.shadowBlur = 40
  ctx.fillText(fit(ctx, t(`profile.wr.persona.${d.persona}.n`), W - 200), W / 2, y + 110)
  ctx.shadowBlur = 0
  return cv
}

/** condivide l'immagine (telefono) o la scarica; dice cosa è successo */
export async function shareCanvas(cv: HTMLCanvasElement, file: string, text: string): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'))
  if (!blob) return 'failed'
  const f = new File([blob], file, { type: 'image/png' })
  if (navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f], text })
    } catch {
      /* annullata */
    }
    return 'shared'
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}
