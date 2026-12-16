// WatchNote: statistiche del profilo, come in Cardinal. Tutto dai dati che ci sono già.
// Le date: un titolo ha il giorno in cui è entrato in lista (created_at), un episodio l'ultima volta che è
// stato segnato visto (watched_at). Rivedere un episodio lo sposta al giorno nuovo.
import type { TitleRow, TitleStatus, TitleType } from '../../types/database'
import { infos, ms, views, type Lib, type TitleInfo } from './library'

export interface MonthBucket {
  y: number
  m: number
  n: number
  /** titoli con quante visioni in quel mese */
  list: { t: TitleRow; n: number }[]
}

export function lastMonths(now = new Date()) {
  return Array.from({ length: 12 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + k, 1)
    return { y: d.getFullYear(), m: d.getMonth() }
  })
}

const byName = (a: { t: TitleRow }, b: { t: TitleRow }) => a.t.name.localeCompare(b.t.name)

export function profileStats(lib: Lib, now = new Date()) {
  const all = infos(lib)
  const shows = all.filter((i) => i.t.type !== 'movie')
  const movies = all.filter((i) => i.t.type === 'movie')
  const tracked = shows.filter((i) => i.total > 0)
  const epTotal = tracked.reduce((a, i) => a + i.total, 0)
  const epWatched = tracked.reduce((a, i) => a + i.watched, 0)

  const byStatus = (s: TitleStatus) => all.filter((i) => i.t.status === s).sort(byName)
  // quasi finite: iniziate e con al massimo 3 episodi da vedere
  const near = tracked.filter((i) => i.watched > 0 && i.left > 0 && i.left <= 3).sort((a, b) => a.left - b.left || byName(a, b))

  const typeRows = (['series', 'anime', 'movie'] as TitleType[]).map((type) => {
    const list = all.filter((i) => i.t.type === type).sort(byName)
    return { type, n: list.length, list }
  })
  // i titoli più visti, per episodi (i film contano le volte che li hai visti)
  const top = [...all]
    .map((i) => ({ i, n: i.t.type === 'movie' ? i.t.watch_count : i.eps.reduce((a, e) => a + (e.watch_count > 0 ? 1 : 0), 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.i.t.name.localeCompare(b.i.t.name))
    .slice(0, 5)

  // ultimi 12 mesi: visioni per mese e titoli in lista alla fine di ogni mese
  const months: MonthBucket[] = lastMonths(now).map((b) => ({ ...b, n: 0, list: [] }))
  for (const v of views(lib)) {
    const d = new Date(v.at)
    const b = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth())
    if (!b) continue
    b.n++
    const e = b.list.find((x) => x.t.id === v.t.id)
    if (e) e.n++
    else b.list.push({ t: v.t, n: 1 })
  }
  months.forEach((b) => b.list.sort((a, c) => c.n - a.n || byName(a, c)))
  const growth = months.map((b) => {
    const end = new Date(b.y, b.m + 1, 1).getTime()
    return { ...b, total: lib.titles.filter((t) => !ms(t.created_at) || ms(t.created_at) < end).length }
  })

  return {
    titles: all.length,
    shows: shows.length,
    movies: movies.length,
    moviesSeen: movies.filter((i) => i.watched).length,
    epTotal,
    epWatched,
    epLeft: epTotal - epWatched,
    watchedList: tracked.filter((i) => i.watched).sort((a, b) => b.watched - a.watched || byName(a, b)),
    leftList: tracked.filter((i) => i.left).sort((a, b) => b.left - a.left || byName(a, b)),
    completed: byStatus('completed'),
    watching: byStatus('watching'),
    planned: byStatus('plan_to_watch'),
    dropped: byStatus('dropped'),
    near,
    types: typeRows,
    top,
    months,
    growth,
  }
}
export type ProfileStats = ReturnType<typeof profileStats>
export type { TitleInfo }
