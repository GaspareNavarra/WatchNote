// WatchNote: obiettivi e livello dello spettatore, come in Cardinal.
// Percorsi (TRACKS) a livelli che salgono: ogni livello è un obiettivo con il suo id (non cambiarlo: chi l'ha
// sbloccato lo tiene). Ogni livello vale punti secondo la rarità (tier 1-5) e i punti fanno salire il livello
// dello spettatore, fino a 30. Alcuni sono segreti: nome e traguardo si scoprono sbloccandoli.
// Gli sbloccati stanno in profiles.achievements = { id: ms } e restano anche togliendo titoli.
// Nomi e descrizioni sono nei testi (profile.achv.*), qui solo numeri e chiavi.
import type { ProfileRow } from '../../types/database'
import { DAY, dayStart, infos, isMovie, ms, views, type Lib } from './library'

export type Cat = 'coll' | 'watch' | 'comp' | 'long' | 'expl' | 'time' | 'app' | 'secret'
export const CATS: Cat[] = ['coll', 'watch', 'comp', 'long', 'expl', 'time', 'app', 'secret']
export const POINTS = [0, 10, 25, 50, 100, 200]

export interface Level {
  id: string
  goal: number
  tier: number
  key: StatKey
  track: string
}
export interface Track {
  id: string
  cat: Cat
  key: StatKey
  levels: Level[]
  secret?: boolean
  /** dove andare per avanzare: nome della rotta e testo del pulsante */
  go?: { route: string; query?: Record<string, string>; label: string }
  note?: boolean
}

type Row = [id: string, goal: number, tier: number]
const T = (id: string, cat: Cat, key: StatKey, levels: Row[], more: Partial<Track> = {}): Track => ({
  id,
  cat,
  key,
  ...more,
  levels: levels.map(([lid, goal, tier]) => ({ id: lid, goal, tier, key, track: id })),
})

export const TRACKS: Track[] = [
  T('titles', 'coll', 'titles', [['tit1', 1, 1], ['tit10', 10, 1], ['tit25', 25, 1], ['tit50', 50, 2], ['tit100', 100, 2], ['tit250', 250, 3], ['tit500', 500, 4], ['tit1000', 1000, 5]], { go: { route: 'search', label: 'search' } }),
  T('started', 'coll', 'started', [['sta5', 5, 1], ['sta15', 15, 2], ['sta30', 30, 3], ['sta60', 60, 4]]),
  T('eps', 'watch', 'eps', [['ep1', 1, 1], ['ep25', 25, 1], ['ep100', 100, 2], ['ep250', 250, 2], ['ep500', 500, 3], ['ep1000', 1000, 4], ['ep2500', 2500, 4], ['ep5000', 5000, 5]]),
  T('movies', 'watch', 'movies', [['mov1', 1, 1], ['mov10', 10, 1], ['mov25', 25, 2], ['mov50', 50, 3], ['mov100', 100, 4], ['mov250', 250, 5]]),
  T('done', 'comp', 'done', [['done1', 1, 1], ['done5', 5, 2], ['done10', 10, 3], ['done25', 25, 3], ['done50', 50, 4], ['done100', 100, 5]]),
  T('rewatch', 'comp', 'rewatch', [['rew1', 1, 1], ['rew10', 10, 2], ['rew50', 50, 3]]),
  T('longDone', 'long', 'longDone', [['long24', 24, 2], ['long50', 50, 3], ['long100', 100, 4], ['long500', 500, 5]]),
  T('binge', 'long', 'binge', [['bin5', 5, 1], ['bin10', 10, 2], ['bin20', 20, 3], ['bin40', 40, 5]], { note: true }),
  T('types', 'expl', 'types', [['typ3', 3, 1]]),
  T('anime', 'expl', 'anime', [['ani1', 1, 1], ['ani10', 10, 2], ['ani25', 25, 3]]),
  T('days', 'time', 'days', [['day30', 30, 1], ['day100', 100, 2], ['day365', 365, 3], ['day730', 730, 4], ['day1095', 1095, 5]], { note: true }),
  T('months', 'time', 'months', [['mon3', 3, 1], ['mon6', 6, 2], ['mon12', 12, 3], ['mon24', 24, 4], ['mon36', 36, 5]], { note: true }),
  T('watchDays', 'time', 'watchDays', [['wd7', 7, 1], ['wd30', 30, 2], ['wd100', 100, 3], ['wd365', 365, 5]], { note: true }),
  T('profile', 'app', 'profile', [['prof3', 3, 1]], { go: { route: 'settings-account', query: { edit: '1' }, label: 'edit' } }),
  T('friends', 'app', 'friends', [['fri1', 1, 1], ['fri5', 5, 2], ['fri15', 15, 3]], { go: { route: 'chat-friends', label: 'friends' } }),
  T('e42', 'secret', 'e42', [['s42', 1, 2]], { secret: true }),
  T('night', 'secret', 'night', [['night', 1, 2]], { secret: true }),
  T('fan', 'secret', 'fan', [['fan3', 3, 3]], { secret: true }),
]
export const ACHIEVEMENTS = TRACKS.flatMap((t) => t.levels)
const TOTAL = ACHIEVEMENTS.reduce((a, x) => a + POINTS[x.tier], 0)

/* Livello dello spettatore: 30 livelli, l'ultimo solo con tutti i punti; i primi arrivano presto, gli ultimi molto piano. */
export const CAP = 30
const need = (L: number) => (L <= 1 ? 0 : Math.round((TOTAL * ((L - 1) / (CAP - 1)) ** 1.8) / 5) * 5)
/** soglie dei titoli: i nomi sono in profile.rank.<n> */
const RANKS = [1, 5, 10, 15, 20, 25, 30]
export function levelOf(points: number) {
  let L = 1
  while (L < CAP && points >= need(L + 1)) L++
  const rank = RANKS.filter((r) => r <= L).at(-1) ?? 1
  return { L, rank, from: need(L), to: L < CAP ? need(L + 1) : null, points }
}

/* ---------------- I numeri della lista ---------------- */
export type StatKey =
  | 'titles' | 'started' | 'eps' | 'movies' | 'done' | 'rewatch' | 'longDone' | 'binge' | 'types' | 'anime'
  | 'days' | 'months' | 'watchDays' | 'profile' | 'friends' | 'e42' | 'night' | 'fan'
export type Stats = Record<StatKey, number>

export interface Extra {
  profile: ProfileRow | null
  friends: number
  now?: number
}

export function libStats(lib: Lib, extra: Extra): Stats {
  const st = Object.fromEntries(
    ['titles', 'started', 'eps', 'movies', 'done', 'rewatch', 'longDone', 'binge', 'types', 'anime', 'days', 'months', 'watchDays', 'profile', 'friends', 'e42', 'night', 'fan'].map((k) => [k, 0])
  ) as Stats
  const now = extra.now ?? Date.now()
  const all = infos(lib)
  const types = new Set<string>()
  const months = new Set<number>()
  let first = Infinity
  st.titles = all.length
  for (const i of all) {
    const t = i.t
    if (i.watched) types.add(t.type)
    if (isMovie(t)) {
      if (i.watched) st.movies++
      if (t.watch_count >= 2) st.rewatch++
      st.fan = Math.max(st.fan, t.watch_count)
    } else {
      st.eps += i.watched
      if (i.watched) st.started++
      if (i.done) {
        st.done++
        st.longDone = Math.max(st.longDone, i.total)
      }
      if (t.type === 'anime' && i.watched) st.anime++
      for (const e of i.eps) {
        if (e.watch_count >= 2) st.rewatch++
        if (e.watch_count > 0 && e.episode_number === 42) st.e42 = 1
      }
    }
    const added = ms(t.created_at)
    if (added) {
      first = Math.min(first, added)
      const d = new Date(added)
      months.add(d.getFullYear() * 12 + d.getMonth())
    }
  }
  // giorni con una visione, notte fonda, episodi dello stesso titolo nello stesso giorno
  const days = new Set<number>()
  const perDay = new Map<string, number>()
  for (const v of views(lib)) {
    if (!v.at) continue
    days.add(dayStart(v.at))
    const h = new Date(v.at).getHours()
    if (v.ep && h >= 3 && h < 5) st.night = 1
    if (v.ep) {
      const k = `${v.t.id}:${dayStart(v.at)}`
      perDay.set(k, (perDay.get(k) ?? 0) + 1)
    }
  }
  st.watchDays = days.size
  st.binge = Math.max(0, ...perDay.values())
  st.types = types.size
  st.months = months.size
  st.days = first < Infinity ? Math.max(0, Math.floor((now - first) / DAY)) : 0
  const p = extra.profile
  st.profile = (p?.avatar_url ? 1 : 0) + (p?.bio ? 1 : 0) + (p?.banner && p.banner !== 'vetro' ? 1 : 0)
  st.friends = extra.friends
  return st
}

/** obiettivi raggiunti e non ancora segnati */
export function freshAchievements(st: Stats, got: Record<string, number>) {
  return ACHIEVEMENTS.filter((x) => !got[x.id] && st[x.key] >= x.goal)
}

export const pointsOf = (got: Record<string, number>) => ACHIEVEMENTS.reduce((a, x) => a + (got[x.id] ? POINTS[x.tier] : 0), 0)

/** stato di un percorso: livelli presi, il prossimo, quanto manca */
export function trackState(t: Track, st: Stats, got: Record<string, number>) {
  const done = t.levels.filter((l) => got[l.id])
  const next = t.levels.find((l) => !got[l.id]) ?? null
  const top = done.at(-1) ?? null
  const v = st[t.key]
  const frac = next ? Math.max(0, Math.min(1, v / next.goal)) : 1
  return { done, next, top, v, frac, hidden: !!t.secret && !done.length }
}
export type TrackState = ReturnType<typeof trackState>

/** i tre livelli bloccati più vicini (non segreti) */
export function nearest(st: Stats, got: Record<string, number>, k = 3) {
  return TRACKS.filter((t) => !t.secret)
    .map((t) => ({ t, s: trackState(t, st, got) }))
    .filter(({ s }) => s.next && s.frac > 0)
    .sort((a, b) => b.s.frac - a.s.frac || a.s.next!.tier - b.s.next!.tier)
    .slice(0, k)
}

export const shortGoal = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n))
