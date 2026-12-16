// WatchNote: i dati della lista come li usano profilo, statistiche, obiettivi e riepiloghi.
// Tutto è calcolato da titoli ed episodi che ci sono già: niente tabelle in più.
import type { EpisodeRow, TitleRow, TitleType } from '../../types/database'

export interface Lib {
  titles: TitleRow[]
  eps: Record<string, EpisodeRow[]>
}

export interface TitleInfo {
  t: TitleRow
  eps: EpisodeRow[]
  /** episodi visti (per un film: 1 se visto) */
  watched: number
  /** episodi in lista (per un film: 1) */
  total: number
  left: number
  /** visto tutto: il film, o tutti gli episodi in lista */
  done: boolean
}

export const isMovie = (t: TitleRow) => t.type === 'movie'
export const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() || 0 : 0)

export function titleInfo(lib: Lib, t: TitleRow): TitleInfo {
  if (isMovie(t)) {
    const w = t.watch_count > 0 ? 1 : 0
    return { t, eps: [], watched: w, total: 1, left: 1 - w, done: !!w }
  }
  const eps = lib.eps[t.id] ?? []
  const watched = eps.filter((e) => e.watch_count > 0).length
  return { t, eps, watched, total: eps.length, left: eps.length - watched, done: eps.length > 0 && watched === eps.length }
}

export const infos = (lib: Lib) => lib.titles.map((t) => titleInfo(lib, t))

/** Una visione: un episodio o un film segnato visto, con l'ora dell'ultima volta.
 *  Gli episodi hanno watched_at; i film lo hanno dalla colonna titles.watched_at (se manca, l'ultima modifica). */
export interface View {
  t: TitleRow
  at: number
  ep: EpisodeRow | null
}

export function views(lib: Lib): View[] {
  const out: View[] = []
  for (const t of lib.titles) {
    if (isMovie(t)) {
      if (t.watch_count > 0) out.push({ t, at: ms(t.watched_at) || ms(t.updated_at), ep: null })
      continue
    }
    for (const e of lib.eps[t.id] ?? []) {
      if (e.watch_count > 0) out.push({ t, at: ms(e.watched_at) || ms(t.updated_at), ep: e })
    }
  }
  return out
}

/** ultima visione di un titolo finito: il momento in cui è stato completato */
export function finishedAt(i: TitleInfo) {
  if (!i.done) return 0
  if (isMovie(i.t)) return ms(i.t.watched_at) || ms(i.t.updated_at)
  return Math.max(0, ...i.eps.map((e) => ms(e.watched_at)))
}

export const TYPES: TitleType[] = ['series', 'anime', 'movie']
export const dayStart = (t: number) => new Date(new Date(t).toDateString()).getTime()
export const DAY = 864e5
