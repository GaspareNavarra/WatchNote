// WatchNote: obiettivi, livello e riepiloghi dello spettatore, calcolati dalla lista e salvati nel profilo.
// Il controllo degli obiettivi gira da solo (App.vue) quando cambiano titoli o episodi: chi sblocca qualcosa
// lo vede subito, non solo aprendo il profilo.
// Prima che su Supabase esistano le colonne nuove (profiles.achievements e profiles.wrapped, vedi schema.sql)
// il profilo non le ha: allora si mostra tutto ma non si salva niente.
import { defineStore } from 'pinia'
import { useTitlesStore } from './titles'
import { useProfileStore } from './profile'
import { useFriendsStore } from './friends'
import { useNsfwStore } from './nsfw'
import { freshAchievements, levelOf, libStats, pointsOf, type Level } from '../lib/profile/achievements'
import { editions, computeWrapped, type Edition, type Saved } from '../lib/profile/wrapped'
import type { Lib } from '../lib/profile/library'

export const useProgressStore = defineStore('progress', {
  state: () => ({
    /** ultimi sbloccati, per l'avviso */
    fresh: [] as Level[],
    checking: false,
  }),
  getters: {
    lib(): Lib {
      const titles = useTitlesStore()
      // i titoli +18 non contano mai: né statistiche, né obiettivi, né riepiloghi
      return { titles: titles.clean, eps: titles.episodesByTitle }
    },
    /** la libreria da mostrare nelle statistiche: in modalità +18 quella +18 (obiettivi e riepiloghi restano su lib) */
    viewLib(): Lib {
      const titles = useTitlesStore()
      return { titles: useNsfwStore().on ? titles.shown : titles.clean, eps: titles.episodesByTitle }
    },
    got(): Record<string, number> {
      return useProfileStore().profile?.achievements ?? {}
    },
    saved(): Saved {
      return useProfileStore().profile?.wrapped ?? {}
    },
    stats(): ReturnType<typeof libStats> {
      return libStats(this.lib, { profile: useProfileStore().profile, friends: useFriendsStore().friends.length })
    },
    level(): ReturnType<typeof levelOf> {
      return levelOf(pointsOf(this.got))
    },
    /** si può salvare: il profilo ha già le colonne nuove */
    canSave(): boolean {
      const p = useProfileStore().profile
      return !!p && p.achievements !== undefined
    },
    who(): string {
      return useProfileStore().profile?.nickname || '—'
    },
  },
  actions: {
    /** segna gli obiettivi raggiunti; restituisce quelli nuovi */
    async check(): Promise<Level[]> {
      const titles = useTitlesStore()
      const profile = useProfileStore()
      if (!titles.episodesLoaded || !this.canSave || this.checking) return []
      // gli amici contano quando sono stati caricati (pagina Chat); prima non si toglie niente a nessuno
      const fresh = freshAchievements(this.stats, this.got)
      this.freezeWrapped()
      if (!fresh.length) return []
      this.checking = true
      try {
        const now = Date.now()
        const next = { ...this.got, ...Object.fromEntries(fresh.map((x) => [x.id, now])) }
        await profile.updateProfile({ achievements: next })
        this.fresh = fresh
        return fresh
      } catch {
        return []
      } finally {
        this.checking = false
      }
    },

    /** i riepiloghi con il periodo finito si fermano: si salvano così come sono */
    async freezeWrapped(now = Date.now()) {
      if (!this.canSave) return
      const profile = useProfileStore()
      const add: Saved = {}
      for (const e of editions(this.lib, this.got, this.saved, now)) {
        if (now > e.to && !this.saved[e.id]) add[e.id] = { at: now, d: computeWrapped(this.lib, e, this.who, this.got, now) }
      }
      if (!Object.keys(add).length || profile.profile?.wrapped === undefined) return
      try {
        await profile.updateProfile({ wrapped: { ...this.saved, ...add } })
      } catch {
        /* si riprova al prossimo controllo */
      }
    },

    editions(now = Date.now()): Edition[] {
      return editions(this.lib, this.got, this.saved, now)
    },
  },
})
