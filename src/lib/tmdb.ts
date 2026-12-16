import { useLocaleStore } from '../stores/locale'

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY as string

const TMDB_LANGUAGE_BY_LOCALE: Record<string, string> = {
  it: 'it-IT',
  en: 'en-US',
}
const TMDB_BASE_URL = 'https://api.themoviedb.org/3'
export const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500'

export type TmdbMediaType = 'movie' | 'tv'

export type TmdbSearchResult = {
  id: number
  mediaType: TmdbMediaType
  title: string
  overview: string
  posterPath: string | null
  year: string | null
  adult: boolean
}

export type TmdbSeasonSummary = {
  seasonNumber: number
  name: string
  episodeCount: number
}

export type TmdbTvDetails = {
  id: number
  name: string
  overview: string
  posterPath: string | null
  year: string | null
  adult: boolean
  seasons: TmdbSeasonSummary[]
}

export type TmdbMovieDetails = {
  id: number
  name: string
  overview: string
  posterPath: string | null
  year: string | null
  adult: boolean
}

export type TmdbEpisodeSummary = {
  episodeNumber: number
  name: string
}

function assertApiKey() {
  if (!TMDB_API_KEY) {
    throw new Error('Manca VITE_TMDB_API_KEY nel file .env')
  }
}

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  assertApiKey()
  const url = new URL(`${TMDB_BASE_URL}${path}`)
  url.searchParams.set('api_key', TMDB_API_KEY)
  const locale = useLocaleStore().locale
  url.searchParams.set('language', TMDB_LANGUAGE_BY_LOCALE[locale] ?? 'it-IT')
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  const res = await fetch(url.toString())
  if (!res.ok) {
    throw new Error(`TMDB error ${res.status}: ${res.statusText}`)
  }
  return res.json() as Promise<T>
}

type TmdbRawMovie = {
  id: number
  title: string
  overview: string
  poster_path: string | null
  release_date: string | null
  adult?: boolean
}

type TmdbRawTv = {
  id: number
  name: string
  overview: string
  poster_path: string | null
  first_air_date: string | null
  adult?: boolean
}

// adult: in modalità +18 la ricerca comprende anche i titoli per adulti
export async function searchMovies(query: string, adult = false): Promise<TmdbSearchResult[]> {
  const data = await tmdbFetch<{ results: TmdbRawMovie[] }>('/search/movie', { query, include_adult: String(adult) })
  return data.results.map((m) => ({
    id: m.id,
    mediaType: 'movie' as const,
    title: m.title,
    overview: m.overview,
    posterPath: m.poster_path,
    year: m.release_date ? m.release_date.slice(0, 4) : null,
    adult: !!m.adult,
  }))
}

export async function searchTv(query: string, adult = false): Promise<TmdbSearchResult[]> {
  const data = await tmdbFetch<{ results: TmdbRawTv[] }>('/search/tv', { query, include_adult: String(adult) })
  return data.results.map((t) => ({
    id: t.id,
    mediaType: 'tv' as const,
    title: t.name,
    overview: t.overview,
    posterPath: t.poster_path,
    year: t.first_air_date ? t.first_air_date.slice(0, 4) : null,
    adult: !!t.adult,
  }))
}

type TmdbRawTrendingItem = {
  id: number
  media_type: 'movie' | 'tv' | 'person'
  title?: string
  name?: string
  overview: string
  poster_path: string | null
  release_date?: string | null
  first_air_date?: string | null
  adult?: boolean
}

export async function getTrendingAll(): Promise<TmdbSearchResult[]> {
  const data = await tmdbFetch<{ results: TmdbRawTrendingItem[] }>('/trending/all/week')
  return data.results
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .map((r) =>
      r.media_type === 'movie'
        ? {
            id: r.id,
            mediaType: 'movie' as const,
            title: r.title ?? '',
            overview: r.overview,
            posterPath: r.poster_path,
            year: r.release_date ? r.release_date.slice(0, 4) : null,
            adult: !!r.adult,
          }
        : {
            id: r.id,
            mediaType: 'tv' as const,
            title: r.name ?? '',
            overview: r.overview,
            posterPath: r.poster_path,
            year: r.first_air_date ? r.first_air_date.slice(0, 4) : null,
            adult: !!r.adult,
          }
    )
}

export async function getTvDetails(tvId: number): Promise<TmdbTvDetails> {
  const data = await tmdbFetch<{
    id: number
    name: string
    overview: string
    poster_path: string | null
    first_air_date: string | null
    adult?: boolean
    seasons: { season_number: number; name: string; episode_count: number }[]
  }>(`/tv/${tvId}`)

  return {
    id: data.id,
    name: data.name,
    overview: data.overview,
    posterPath: data.poster_path,
    year: data.first_air_date ? data.first_air_date.slice(0, 4) : null,
    adult: !!data.adult,
    seasons: data.seasons
      .filter((s) => s.season_number > 0)
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        episodeCount: s.episode_count,
      })),
  }
}

export async function getMovieDetails(movieId: number): Promise<TmdbMovieDetails> {
  const data = await tmdbFetch<{
    id: number
    title: string
    overview: string
    poster_path: string | null
    release_date: string | null
    adult?: boolean
  }>(`/movie/${movieId}`)

  return {
    id: data.id,
    name: data.title,
    overview: data.overview,
    posterPath: data.poster_path,
    year: data.release_date ? data.release_date.slice(0, 4) : null,
    adult: !!data.adult,
  }
}

export async function getSeasonEpisodes(tvId: number, seasonNumber: number): Promise<TmdbEpisodeSummary[]> {
  const data = await tmdbFetch<{ episodes: { episode_number: number; name: string }[] }>(
    `/tv/${tvId}/season/${seasonNumber}`
  )
  return data.episodes.map((e) => ({ episodeNumber: e.episode_number, name: e.name }))
}

export function tmdbPosterUrl(posterPath: string | null): string | null {
  return posterPath ? `${TMDB_IMAGE_BASE_URL}${posterPath}` : null
}

/** Hentai per TMDB: spesso non è segnato "adult", ma ha la parola chiave "hentai" */
export async function hasHentaiKeyword(kind: 'movie' | 'tv', id: number): Promise<boolean> {
  const d = await tmdbFetch<{ keywords?: { name: string }[]; results?: { name: string }[] }>(`/${kind}/${id}/keywords`)
  return (d.keywords ?? d.results ?? []).some((k) => /hentai/i.test(k.name))
}

/** "Non sai cosa guardare?": una pagina di serie popolari, mai per adulti */
export async function discoverTv(page: number): Promise<TmdbSearchResult[]> {
  const data = await tmdbFetch<{ results: TmdbRawTv[] }>('/discover/tv', {
    sort_by: 'popularity.desc',
    include_adult: 'false',
    'vote_count.gte': '200',
    page: String(page),
  })
  return data.results
    .filter((t) => !t.adult)
    .map((t) => ({
      id: t.id,
      mediaType: 'tv' as const,
      title: t.name,
      overview: t.overview,
      posterPath: t.poster_path,
      year: t.first_air_date ? t.first_air_date.slice(0, 4) : null,
      adult: false,
    }))
}
