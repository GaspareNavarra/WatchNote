// WatchNote: i riepiloghi dello spettatore, come in Cardinal ("come il wrapped di Spotify").
// Due edizioni l'anno, che escono da sole: l'estate (gennaio-giugno) il primo lunedì di luglio, l'anno intero
// il primo lunedì di dicembre. Ogni anno ricompaiono aggiornate, senza toccare il codice.
// I numeri vengono dalle date delle visioni (watched_at di episodi e film) e dall'ingresso in lista dei titoli.
// Una visione rivista più avanti si sposta alla data nuova: per questo, finito il periodo, il riepilogo si ferma
// e si salva in profiles.wrapped, così quello che fai dopo non cambia un riepilogo già uscito.
import type { TitleRow, TitleType } from '../../types/database'
import { ACHIEVEMENTS, POINTS, levelOf, pointsOf } from './achievements'
import { DAY, dayStart, finishedAt, infos, ms, views, type Lib } from './library'

export type Kind = 'anno' | 'estate'
export interface Edition {
  id: string
  Y: number
  kind: Kind
  from: number
  to: number
  pub: number
  months: number
}

/** il primo lunedì del mese (m da 0), a mezzanotte dell'ora locale */
export function firstMonday(Y: number, m: number) {
  const d = new Date(Y, m, 1)
  return new Date(Y, m, 1 + ((8 - d.getDay()) % 7))
}
export function edition(Y: number, kind: Kind): Edition {
  const year = kind === 'anno'
  return {
    id: `${Y}-${kind}`,
    Y,
    kind,
    from: new Date(Y, 0, 1).getTime(),
    to: (year ? new Date(Y + 1, 0, 1) : new Date(Y, 6, 1)).getTime() - 1,
    pub: firstMonday(Y, year ? 11 : 6).getTime(),
    months: year ? 12 : 6,
  }
}

export interface Saved {
  [id: string]: { at: number; d: unknown }
}

function firstActivity(lib: Lib, got: Record<string, number>, saved: Saved) {
  let t = Infinity
  for (const x of lib.titles) if (ms(x.created_at)) t = Math.min(t, ms(x.created_at))
  for (const v of views(lib)) if (v.at) t = Math.min(t, v.at)
  for (const v of Object.values(got)) t = Math.min(t, v)
  for (const k of Object.keys(saved)) t = Math.min(t, edition(+k.slice(0, 4), 'anno').from)
  return t < Infinity ? t : 0
}
function hasActivity(lib: Lib, e: Edition, now: number) {
  const end = Math.min(e.to, now)
  const inP = (t: number) => t >= e.from && t <= end
  return lib.titles.some((t) => inP(ms(t.created_at))) || views(lib).some((v) => inP(v.at))
}

/** tutte le edizioni uscite fino a `now`, dalla più recente, solo quelle con qualcosa dentro */
export function editions(lib: Lib, got: Record<string, number>, saved: Saved, now = Date.now()) {
  const first = firstActivity(lib, got, saved)
  if (!first) return []
  const out: Edition[] = []
  for (let Y = new Date(now).getFullYear(); Y >= new Date(first).getFullYear(); Y--) {
    for (const kind of ['anno', 'estate'] as Kind[]) {
      const e = edition(Y, kind)
      if (e.pub > now || e.to < first) continue
      if (saved[e.id] || hasActivity(lib, e, now)) out.push(e)
    }
  }
  return out
}
/** la prossima edizione che uscirà */
export function nextEdition(now = Date.now()) {
  const Y = new Date(now).getFullYear()
  return [edition(Y, 'estate'), edition(Y, 'anno'), edition(Y + 1, 'estate')].find((e) => e.pub > now)!
}

/* ---------------- Dati di un riepilogo ----------------
   Solo dati semplici (niente righe del database), così si salvano e si rileggono così come sono. */
export interface Pick {
  id: string
  title: string
  thumb: string | null
  type: TitleType
}
export interface WrappedData {
  id: string
  at: number
  who: string
  eps: number
  movies: number
  epsM: number[]
  bestEps: number
  fresh: number
  freshCovers: Pick[]
  titles: number
  top: (Pick & { e: number; m: number })[]
  types: Record<TitleType, number>
  fav: TitleType | null
  days: number
  streak: number
  busy: { t: number; n: number } | null
  done: Pick[]
  nDone: number
  achv: number
  pts: number
  rare: { id: string; tier: number } | null
  first: (Pick & { s: number | null; n: number | null; t: number }) | null
  level: { L: number; rank: number; points: number }
  persona: string
}

const pick = (t: TitleRow): Pick => ({ id: t.id, title: t.name, thumb: t.poster_url, type: t.type })

export function computeWrapped(lib: Lib, e: Edition, who: string, got: Record<string, number>, now = Date.now()): WrappedData {
  const end = Math.min(e.to, now)
  const inP = (t: number) => t >= e.from && t <= end
  const vs = views(lib).filter((v) => inP(v.at))
  const epV = vs.filter((v) => v.ep)
  const mvV = vs.filter((v) => !v.ep)
  const epsM = Array(e.months).fill(0) as number[]
  for (const v of epV) {
    const i = new Date(v.at).getMonth()
    if (i < e.months) epsM[i]++
  }
  const mx = Math.max(...epsM)
  const bestEps = mx ? epsM.indexOf(mx) : -1

  const fresh = lib.titles.filter((t) => inP(ms(t.created_at)))
  // il titolo del periodo: più episodi visti (un film conta come 3, così un film amato può vincere su una serie appena iniziata)
  const score = new Map<TitleRow, { e: number; m: number }>()
  for (const v of vs) {
    const s = score.get(v.t) ?? { e: 0, m: 0 }
    if (v.ep) s.e++
    else s.m++
    score.set(v.t, s)
  }
  const top = [...score]
    .sort((a, b) => b[1].e + b[1].m * 3 - (a[1].e + a[1].m * 3))
    .slice(0, 5)
    .map(([t, s]) => ({ ...pick(t), ...s }))
  const types: Record<TitleType, number> = { series: 0, anime: 0, movie: 0 }
  for (const v of vs) types[v.t.type]++
  const fav = (Object.entries(types) as [TitleType, number][]).sort((a, b) => b[1] - a[1])[0]
  // costanza: giorni con una visione, i giorni di fila più lunghi, il giorno più pieno
  const perDay = new Map<number, number>()
  for (const v of vs) perDay.set(dayStart(v.at), (perDay.get(dayStart(v.at)) ?? 0) + 1)
  const sorted = [...perDay.keys()].sort((a, b) => a - b)
  let streak = sorted.length ? 1 : 0
  let cur = 1
  for (let i = 1; i < sorted.length; i++) {
    cur = Math.round((sorted[i] - sorted[i - 1]) / DAY) === 1 ? cur + 1 : 1
    streak = Math.max(streak, cur)
  }
  const busy = [...perDay].sort((a, b) => b[1] - a[1])[0] ?? null
  // titoli finiti nel periodo: l'ultima visione che mancava è nel periodo
  const done = infos(lib)
    .filter((i) => i.done && inP(finishedAt(i)))
    .sort((a, b) => finishedAt(a) - finishedAt(b))
  const achv = ACHIEVEMENTS.filter((x) => got[x.id] && inP(got[x.id]))
  const rare = achv.reduce<(typeof achv)[number] | null>((r, x) => (!r || x.tier > r.tier ? x : r), null)
  const firstV = vs.length ? vs.reduce((a, b) => (b.at < a.at ? b : a)) : null
  const lv = levelOf(pointsOf(got))
  const d: WrappedData = {
    id: e.id,
    at: now,
    who,
    eps: epV.length,
    movies: mvV.length,
    epsM,
    bestEps,
    fresh: fresh.length,
    freshCovers: fresh.slice(0, 5).map(pick),
    titles: score.size,
    top,
    types,
    fav: fav && fav[1] ? fav[0] : null,
    days: perDay.size,
    streak,
    busy: busy ? { t: busy[0], n: busy[1] } : null,
    done: done.slice(0, 6).map((i) => pick(i.t)),
    nDone: done.length,
    achv: achv.length,
    pts: achv.reduce((n, x) => n + POINTS[x.tier], 0),
    rare: rare ? { id: rare.id, tier: rare.tier } : null,
    first: firstV ? { ...pick(firstV.t), s: firstV.ep?.season_number ?? null, n: firstV.ep?.episode_number ?? null, t: firstV.at } : null,
    level: { L: lv.L, rank: lv.rank, points: lv.points },
    persona: '',
  }
  d.persona = persona(d)
  return d
}

/** il tipo di spettatore del periodo: la prima regola che vale (i testi sono in profile.wr.persona.<id>) */
function persona(d: WrappedData) {
  const all = d.eps + d.movies
  if (d.busy && d.busy.n >= 10) return 'maratoneta'
  if (d.nDone >= 3) return 'completista'
  if (d.top[0] && all >= 15 && (d.top[0].e + d.top[0].m) / all >= 0.4) return 'fedele'
  if (d.movies >= 8 && d.movies * 4 >= d.eps) return 'cinefilo'
  if (d.types.anime >= 20 && d.types.anime / all >= 0.5) return 'otaku'
  if (d.streak >= 4) return 'costante'
  return 'esordiente'
}

/** i dati di un'edizione: quella salvata se c'è, altrimenti calcolata adesso */
export function wrappedData(lib: Lib, e: Edition, who: string, got: Record<string, number>, saved: Saved, now = Date.now()) {
  const kept = saved[e.id]?.d as WrappedData | undefined
  return kept ?? computeWrapped(lib, e, who, got, now)
}
