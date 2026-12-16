import { defineStore } from 'pinia'
import { supabase } from '../lib/supabase'
import type { EpisodeRow, ExternalSource, TitleRow, TitleStatus, TitleType } from '../types/database'
import { useAuthStore } from './auth'
import { useNsfwStore } from './nsfw'
import { getAdultFlags } from '../lib/anilist'
import { getMovieDetails, getTvDetails, hasHentaiKeyword } from '../lib/tmdb'

interface NewTitleInput {
  name: string
  type: TitleType
  status?: TitleStatus
  poster_url?: string | null
  overview?: string | null
  notes?: string | null
  rating?: number | null
  external_source?: ExternalSource | null
  external_id?: string | null
  adult?: boolean
}

// i titoli già in lista si controllano (per adulti o no) una volta per sessione
let adultChecked = false
const RESCAN_KEY = 'watchnote-18scan'
const RESCAN = '2'

/** MyAnimeList (via Jikan): hentai se classificato "Rx" o con il genere Hentai. Max ~3 richieste al secondo. */
async function jikanIsHentai(malId: number): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 400))
  const res = await fetch(`https://api.jikan.moe/v4/anime/${malId}`)
  if (res.status === 404) return false
  if (!res.ok) throw new Error(`Jikan ${res.status}`)
  const d = (await res.json()) as { data?: { rating?: string | null; genres?: { name: string }[] } }
  return /^Rx/i.test(d.data?.rating ?? '') || !!d.data?.genres?.some((g) => /hentai/i.test(g.name))
}

interface ImportedEpisode {
  episodeNumber: number
  name: string | null
}

export const useTitlesStore = defineStore('titles', {
  state: () => ({
    titles: [] as TitleRow[],
    episodesByTitle: {} as Record<string, EpisodeRow[]>,
    /** true dopo fetchAllEpisodes: statistiche e obiettivi contano solo con tutti gli episodi */
    episodesLoaded: false,
    loading: false,
    error: null as string | null,
  }),
  getters: {
    /** senza titoli +18: profilo, statistiche e obiettivi contano solo questi, in qualsiasi modalità */
    clean: (state) => state.titles.filter((t) => !t.adult),
    /** quelli da mostrare adesso: in modalità normale niente +18; in modalità +18 solo loro, o tutto con "Unisci le librerie" */
    shown(state): TitleRow[] {
      const nsfw = useNsfwStore()
      if (!nsfw.on) return state.titles.filter((t) => !t.adult)
      return nsfw.merge ? state.titles : state.titles.filter((t) => !!t.adult)
    },
    byType: (state) => (type: TitleType) => state.titles.filter((t) => t.type === type),
    byStatus: (state) => (status: TitleStatus) => state.titles.filter((t) => t.status === status),
    progress: (state) => (titleId: string) => {
      const episodes = state.episodesByTitle[titleId] ?? []
      if (episodes.length === 0) return { watched: 0, total: 0, percent: 0 }
      const watched = episodes.filter((e) => e.watch_count > 0).length
      return { watched, total: episodes.length, percent: Math.round((watched / episodes.length) * 100) }
    },
  },
  actions: {
    async fetchTitles() {
      this.loading = true
      this.error = null
      const { data, error } = await supabase
        .from('titles')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) {
        this.error = error.message
      } else {
        this.titles = data ?? []
        this.checkAdult()
      }
      this.loading = false
    },

    /** Modalità +18: i titoli mai controllati (adult null) si chiedono ad AniList, Jikan e TMDB e si salvano.
     *  Una volta per dispositivo (RESCAN) si ricontrollano anche quelli già segnati "non per adulti",
     *  perché il primo controllo non guardava le parole chiave di TMDB né MyAnimeList.
     *  Se la colonna adult su Supabase non c'è ancora (adult assente) non si fa niente. */
    async checkAdult() {
      if (adultChecked) return
      const rescan = localStorage.getItem(RESCAN_KEY) !== RESCAN
      const todo = this.titles.filter((t) => t.external_id && (t.adult === null || (rescan && t.adult === false)))
      if (!todo.length) {
        if (rescan && this.titles.some((t) => t.adult !== undefined)) localStorage.setItem(RESCAN_KEY, RESCAN)
        return
      }
      adultChecked = true
      const found = new Map<string, boolean>()
      let complete = true
      // anime: a gruppi di 50 (id AniList, o id MyAnimeList per i vecchi da Jikan)
      const anime = todo.filter((t) => t.external_source === 'anilist' || t.external_source === 'jikan')
      for (let i = 0; i < anime.length; i += 50) {
        const part = anime.slice(i, i + 50)
        const num = (s: 'anilist' | 'jikan') => part.filter((t) => t.external_source === s).map((t) => Number(t.external_id))
        try {
          const r = await getAdultFlags(num('anilist'), num('jikan'))
          for (const t of part) {
            const v = (t.external_source === 'anilist' ? r.ids : r.mal).get(Number(t.external_id))
            if (v !== undefined) found.set(t.id, v)
          }
        } catch {
          complete = false
        }
      }
      // i vecchi da Jikan che AniList non conosce (o non segna): si chiede a MyAnimeList ("Rx - Hentai")
      for (const t of anime) {
        if (t.external_source !== 'jikan' || found.get(t.id) === true) continue
        try {
          const v = await jikanIsHentai(Number(t.external_id))
          found.set(t.id, v || !!found.get(t.id))
        } catch {
          complete = false
        }
      }
      // film e serie: "adult" di TMDB o la parola chiave "hentai", pochi per volta
      const tmdb = todo.filter((t) => t.external_source === 'tmdb')
      for (let i = 0; i < tmdb.length; i += 4) {
        await Promise.all(
          tmdb.slice(i, i + 4).map(async (t) => {
            try {
              const id = Number(t.external_id)
              const kind = t.type === 'movie' ? 'movie' : 'tv'
              const d = kind === 'movie' ? await getMovieDetails(id) : await getTvDetails(id)
              found.set(t.id, !!d.adult || (await hasHentaiKeyword(kind, id)))
            } catch {
              complete = false
            }
          })
        )
      }
      for (const v of [true, false]) {
        // un titolo già segnato "non per adulti" si tocca solo se ora risulta per adulti
        const ids = [...found].filter(([id, a]) => a === v && this.titles.find((t) => t.id === id)?.adult !== v).map(([id]) => id)
        if (!ids.length) continue
        const { error } = await supabase.from('titles').update({ adult: v }).in('id', ids)
        if (error) {
          complete = false
          continue
        }
        for (const t of this.titles) if (ids.includes(t.id)) t.adult = v
      }
      if (complete) localStorage.setItem(RESCAN_KEY, RESCAN)
    },

    /** A mano, dalla pagina del titolo: lo sposta dentro o fuori dalla libreria +18 */
    async setAdult(id: string, adult: boolean) {
      await this.updateTitle(id, { adult })
    },

    async addTitle(input: NewTitleInput) {
      const auth = useAuthStore()
      if (!auth.user) throw new Error('Not authenticated')
      let { data, error } = await supabase
        .from('titles')
        .insert({ ...input, user_id: auth.user.id })
        .select()
        .single()
      // la colonna adult su Supabase non c'è ancora: si salva senza
      if (error && 'adult' in input && /adult/i.test(error.message)) {
        const { adult: _skip, ...rest } = input
        ;({ data, error } = await supabase.from('titles').insert({ ...rest, user_id: auth.user.id }).select().single())
      }
      if (error || !data) throw error ?? new Error('insert failed')
      this.titles.unshift(data)
      return data
    },

    async updateTitle(id: string, changes: Partial<TitleRow>) {
      const { data, error } = await supabase
        .from('titles')
        .update(changes)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      const idx = this.titles.findIndex((t) => t.id === id)
      if (idx !== -1) this.titles[idx] = data
      return data
    },

    async deleteTitle(id: string) {
      const { error } = await supabase.from('titles').delete().eq('id', id)
      if (error) throw error
      this.titles = this.titles.filter((t) => t.id !== id)
      delete this.episodesByTitle[id]
    },

    async fetchAllEpisodes() {
      const { data, error } = await supabase.from('episodes').select('*')
      if (error) throw error
      const grouped: Record<string, EpisodeRow[]> = {}
      for (const ep of data ?? []) {
        if (!grouped[ep.title_id]) grouped[ep.title_id] = []
        grouped[ep.title_id].push(ep)
      }
      this.episodesByTitle = grouped
      this.episodesLoaded = true
      return grouped
    },

    async fetchEpisodes(titleId: string) {
      const { data, error } = await supabase
        .from('episodes')
        .select('*')
        .eq('title_id', titleId)
        .order('season_number', { ascending: true })
        .order('episode_number', { ascending: true })
      if (error) throw error
      this.episodesByTitle[titleId] = data ?? []
      return data ?? []
    },

    async importEpisodes(titleId: string, seasonNumber: number, episodes: ImportedEpisode[]) {
      if (episodes.length === 0) return []
      const rows = episodes.map((e) => ({
        title_id: titleId,
        season_number: seasonNumber,
        episode_number: e.episodeNumber,
        name: e.name,
      }))
      const { data, error } = await supabase.from('episodes').insert(rows).select()
      if (error) throw error
      const existing = this.episodesByTitle[titleId] ?? []
      this.episodesByTitle[titleId] = [...existing, ...(data ?? [])]
      await this.recomputeStatus(titleId)
      return data ?? []
    },

    async addEpisode(titleId: string, seasonNumber: number, episodeNumber: number, name?: string) {
      const { data, error } = await supabase
        .from('episodes')
        .insert({ title_id: titleId, season_number: seasonNumber, episode_number: episodeNumber, name })
        .select()
        .single()
      if (error) throw error
      const existing = this.episodesByTitle[titleId] ?? []
      this.episodesByTitle[titleId] = [...existing, data]
      await this.recomputeStatus(titleId)
      return data
    },

    async setEpisodeWatchCount(titleId: string, episodeId: string, count: number) {
      const clamped = Math.max(0, count)
      const { data, error } = await supabase
        .from('episodes')
        .update({ watch_count: clamped })
        .eq('id', episodeId)
        .select()
        .single()
      if (error) throw error
      const existing = this.episodesByTitle[titleId] ?? []
      const idx = existing.findIndex((e) => e.id === episodeId)
      if (idx !== -1) existing[idx] = data
      this.episodesByTitle[titleId] = [...existing]
      await this.recomputeStatus(titleId)
      return data
    },

    async setTitleWatchCount(id: string, count: number) {
      const clamped = Math.max(0, count)
      const status: TitleStatus = clamped > 0 ? 'completed' : 'plan_to_watch'
      return this.updateTitle(id, { watch_count: clamped, status })
    },

    async recomputeStatus(titleId: string) {
      const title = this.titles.find((t) => t.id === titleId)
      if (!title || title.status === 'dropped') return
      const episodes = this.episodesByTitle[titleId] ?? []
      const watched = episodes.filter((e) => e.watch_count > 0).length
      const total = episodes.length
      const next: TitleStatus =
        total === 0 || watched === 0 ? 'plan_to_watch' : watched === total ? 'completed' : 'watching'
      if (next !== title.status) await this.updateTitle(titleId, { status: next })
    },

    async dropTitle(id: string) {
      return this.updateTitle(id, { status: 'dropped' })
    },

    async undropTitle(id: string) {
      const title = this.titles.find((t) => t.id === id)
      if (!title) return
      if (title.type === 'movie') {
        return this.updateTitle(id, { status: title.watch_count > 0 ? 'completed' : 'plan_to_watch' })
      }
      const episodes = this.episodesByTitle[id] ?? (await this.fetchEpisodes(id))
      const watched = episodes.filter((e) => e.watch_count > 0).length
      const total = episodes.length
      const next: TitleStatus = total === 0 || watched === 0 ? 'plan_to_watch' : watched === total ? 'completed' : 'watching'
      return this.updateTitle(id, { status: next })
    },
  },
})
