const ANILIST_URL = 'https://graphql.anilist.co'

export type AniListSearchResult = {
  id: number
  title: string
  titleEnglish: string | null
  synopsis: string
  imageUrl: string | null
  year: number | null
  episodeCount: number | null
  /** per adulti secondo AniList (gli hentai) */
  adult: boolean
}

export type AniListEpisodeSummary = {
  episodeNumber: number
  name: string | null
}

type AniListMedia = {
  id: number
  title: { romaji: string | null; english: string | null }
  description: string | null
  episodes: number | null
  startDate: { year: number | null } | null
  coverImage: { extraLarge: string | null; large: string | null }
  nextAiringEpisode: { episode: number } | null
  isAdult: boolean | null
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// AniList's documented rate limit (https://docs.anilist.co/guide/rate-limiting): 30 requests/minute.
// Every call (including retries) is funneled through this gate so we never dispatch faster than
// that, regardless of how many exported functions are in flight at once.
const MIN_INTERVAL_MS = 2100 // ~28.5 req/min, a safety margin under the 30 req/min ceiling
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 28

let lastDispatch = 0
const dispatchLog: number[] = []
let gate: Promise<void> = Promise.resolve()

function acquireSlot(): Promise<void> {
  const next = gate.then(async () => {
    const sinceLast = Date.now() - lastDispatch
    if (sinceLast < MIN_INTERVAL_MS) {
      await sleep(MIN_INTERVAL_MS - sinceLast)
    }

    for (;;) {
      const cutoff = Date.now() - WINDOW_MS
      while (dispatchLog.length && dispatchLog[0] <= cutoff) dispatchLog.shift()
      if (dispatchLog.length < MAX_PER_WINDOW) break
      await sleep(dispatchLog[0] + WINDOW_MS - Date.now())
    }

    lastDispatch = Date.now()
    dispatchLog.push(lastDispatch)
  })
  gate = next
  return next
}

const MAX_RETRIES = 3

// Quando AniList risponde 429 (troppe richieste) la risposta arriva senza intestazioni CORS: il browser
// la blocca e fetch fallisce come se mancasse la rete. AniList blocca per circa un minuto, e riprovare
// subito allunga il blocco: allora ci si ferma tutti (ogni richiesta della pagina) fino a COOLDOWN.
const COOLDOWN_MS = 65_000
let blockedUntil = 0
const THROTTLED = 'Troppe richieste ad AniList: riprova tra un minuto.'

// Le risposte uguali (stessa query, stesse variabili) si riusano per 10 minuti: cambiare modalità,
// tornare su Cerca o ripetere una ricerca non chiede di nuovo ad AniList.
const CACHE_MS = 10 * 60_000
const CACHE_MAX = 150
const cache = new Map<string, { at: number; data: Promise<unknown> }>()

function anilistFetch<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const key = query + JSON.stringify(variables)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data as Promise<T>
  const data = anilistRequest<T>(query, variables)
  cache.set(key, { at: Date.now(), data })
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
  // gli errori non si tengono: la prossima volta si riprova
  data.catch(() => {
    if (cache.get(key)?.data === data) cache.delete(key)
  })
  return data
}

async function anilistRequest<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  let lastError: Error = new Error('AniList: richiesta fallita')

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (Date.now() < blockedUntil) throw new Error(THROTTLED)
    if (attempt > 0) await sleep(1500 * attempt)
    await acquireSlot()
    if (Date.now() < blockedUntil) throw new Error(THROTTLED)

    let res: Response
    try {
      res = await fetch(ANILIST_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query, variables }),
      })
    } catch {
      // senza rete è un'altra storia; con la rete è quasi sempre il 429 nascosto dal CORS
      if (navigator.onLine === false) throw new Error('Impossibile contattare AniList: sei offline.')
      blockedUntil = Date.now() + COOLDOWN_MS
      throw new Error(THROTTLED)
    }

    if (res.ok) {
      const json = await res.json()
      if (json.errors?.length) {
        throw new Error(`AniList error: ${json.errors[0].message}`)
      }
      return json.data as T
    }

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after'))
      blockedUntil = Date.now() + (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : COOLDOWN_MS)
      throw new Error(THROTTLED)
    }
    if (res.status >= 500) {
      lastError = new Error('AniList non risponde al momento. Riprova tra qualche istante.')
      continue
    }
    throw new Error(`AniList error ${res.status}: ${res.statusText}`)
  }

  throw lastError
}

function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, '').trim()
}

function mapAniListMedia(m: AniListMedia): AniListSearchResult {
  return {
    id: m.id,
    title: m.title.romaji ?? m.title.english ?? '',
    titleEnglish: m.title.english,
    synopsis: m.description ? stripHtml(m.description) : '',
    imageUrl: m.coverImage.extraLarge ?? m.coverImage.large,
    year: m.startDate?.year ?? null,
    episodeCount: m.episodes ?? (m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : null),
    adult: !!m.isAdult,
  }
}

const MEDIA_FIELDS = `
  id
  title { romaji english }
  description(asHtml: false)
  episodes
  startDate { year }
  coverImage { extraLarge large }
  nextAiringEpisode { episode }
  isAdult
`

// Modalità +18: in quella normale niente titoli per adulti; in quella +18 la ricerca li comprende tutti
// e i suggeriti sono solo quelli per adulti (come Cardinal)
const searchQuery = (adult: boolean) => `
  query ($search: String, $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(search: $search, type: ANIME, ${adult ? '' : 'isAdult: false, '}sort: SEARCH_MATCH) {
        ${MEDIA_FIELDS}
      }
    }
  }
`

const topQuery = (adult: boolean) => `
  query ($perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(type: ANIME, isAdult: ${adult}, sort: POPULARITY_DESC) {
        ${MEDIA_FIELDS}
      }
    }
  }
`

const ADULT_FLAGS_QUERY = `
  query ($ids: [Int], $mal: [Int]) {
    a: Page(page: 1, perPage: 50) { media(id_in: $ids, type: ANIME) { id isAdult } }
    b: Page(page: 1, perPage: 50) { media(idMal_in: $mal, type: ANIME) { idMal isAdult } }
  }
`

const EPISODE_COUNT_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      episodes
      nextAiringEpisode { episode }
    }
  }
`

const MEDIA_BY_ID_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
    }
  }
`

export async function searchAnime(query: string, adult = false): Promise<AniListSearchResult[]> {
  const data = await anilistFetch<{ Page: { media: AniListMedia[] } }>(searchQuery(adult), {
    search: query,
    perPage: 12,
  })
  return data.Page.media.map(mapAniListMedia)
}

export async function getAnimeDetails(id: number): Promise<AniListSearchResult> {
  const data = await anilistFetch<{ Media: AniListMedia }>(MEDIA_BY_ID_QUERY, { id })
  return mapAniListMedia(data.Media)
}

export async function getTopAnime(adult = false): Promise<AniListSearchResult[]> {
  const data = await anilistFetch<{ Page: { media: AniListMedia[] } }>(topQuery(adult), { perPage: 12 })
  return data.Page.media.map(mapAniListMedia)
}

/** Per adulti o no, per i titoli già in lista: id AniList e id MyAnimeList (i vecchi titoli da Jikan), al massimo 50 per tipo */
export async function getAdultFlags(ids: number[], mal: number[]): Promise<{ ids: Map<number, boolean>; mal: Map<number, boolean> }> {
  const data = await anilistFetch<{
    a: { media: { id: number; isAdult: boolean | null }[] }
    b: { media: { idMal: number; isAdult: boolean | null }[] }
  }>(ADULT_FLAGS_QUERY, { ids: ids.length ? ids : [0], mal: mal.length ? mal : [0] })
  return {
    ids: new Map(data.a.media.map((m) => [m.id, !!m.isAdult])),
    mal: new Map(data.b.media.map((m) => [m.idMal, !!m.isAdult])),
  }
}

export async function getAnimeEpisodes(animeId: number): Promise<AniListEpisodeSummary[]> {
  const data = await anilistFetch<{
    Media: { episodes: number | null; nextAiringEpisode: { episode: number } | null }
  }>(EPISODE_COUNT_QUERY, { id: animeId })
  // AniList doesn't expose per-episode titles like Jikan did; SeasonBlock.vue already falls back
  // to a generic "Episode N" label when name is null, so that's what airing/completed anime get here.
  const count =
    data.Media.episodes ?? (data.Media.nextAiringEpisode ? data.Media.nextAiringEpisode.episode - 1 : 0)
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({ episodeNumber: i + 1, name: null }))
}

const GENRES_QUERY = `
  query ($ids: [Int], $mal: [Int]) {
    a: Page(page: 1, perPage: 50) { media(id_in: $ids, type: ANIME) { genres } }
    b: Page(page: 1, perPage: 50) { media(idMal_in: $mal, type: ANIME) { genres } }
  }
`

/** I generi degli anime in lista (id AniList e id MyAnimeList), con quante volte compaiono: al massimo 50 per tipo */
export async function getLibraryGenres(ids: number[], mal: number[]): Promise<Map<string, number>> {
  const data = await anilistFetch<{ a: { media: { genres: string[] }[] }; b: { media: { genres: string[] }[] } }>(
    GENRES_QUERY,
    { ids: ids.length ? ids.slice(0, 50) : [0], mal: mal.length ? mal.slice(0, 50) : [0] }
  )
  const count = new Map<string, number>()
  for (const m of [...data.a.media, ...data.b.media]) for (const g of m.genres ?? []) count.set(g, (count.get(g) ?? 0) + 1)
  return count
}

const SURPRISE_QUERY = (adult: boolean, genre: boolean) => `
  query ($p: Int${genre ? ', $g: String' : ''}) {
    Page(page: $p, perPage: 30) {
      media(type: ANIME, isAdult: ${adult}, format_in: [TV, ONA, OVA]${genre ? ', genre: $g' : ''}, sort: POPULARITY_DESC) {
        ${MEDIA_FIELDS}
      }
    }
  }
`

/** "Non sai cosa guardare?": una pagina a caso tra le serie anime più seguite, di un genere o di tutti */
export async function getSurpriseAnime(adult: boolean, genre: string | null, page: number): Promise<AniListSearchResult[]> {
  const data = await anilistFetch<{ Page: { media: AniListMedia[] } }>(
    SURPRISE_QUERY(adult, !!genre),
    genre ? { p: page, g: genre } : { p: page }
  )
  return data.Page.media.map(mapAniListMedia)
}
