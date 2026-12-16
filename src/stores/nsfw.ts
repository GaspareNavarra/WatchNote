// Modalità +18, come in Cardinal: una seconda libreria, per i titoli per adulti (hentai e film per adulti), che non si vede.
// Si apre e si chiude tenendo premuto il logo (1,5 s); la prima volta chiede la maggiore età.
// La modalità vive solo in memoria: ogni apertura dell'app riparte in modalità normale.
// In modalità normale i titoli +18 non compaiono da nessuna parte (Home, Cerca, profilo, statistiche, obiettivi);
// in modalità +18 si vedono solo loro, o tutto insieme con "Unisci le librerie".
import { defineStore } from 'pinia'
import { useThemeStore } from './theme'
import { alarm, softSwap, stamp } from '../lib/nsfw'

const OK_KEY = 'watchnote-18ok'
const MERGE_KEY = 'watchnote-18merge'
export const NSFW_RED = '#ff0022'

const read = (k: string) => {
  try {
    return localStorage.getItem(k) === '1'
  } catch {
    return false
  }
}
const write = (k: string, v: boolean) => {
  try {
    localStorage.setItem(k, v ? '1' : '0')
  } catch {
    // ignore unavailable storage
  }
}

export const useNsfwStore = defineStore('nsfw', {
  state: () => ({
    on: false,
    /** ha già detto di avere almeno 18 anni (su questo dispositivo) */
    ok: read(OK_KEY),
    /** in modalità +18 si vede anche la libreria normale */
    merge: read(MERGE_KEY),
    /** il pannello della maggiore età è aperto */
    asking: false,
  }),
  actions: {
    /** pressione lunga sul logo: entra (chiedendo l'età la prima volta) o esce */
    request() {
      if (this.on) return this.set(false)
      if (this.ok) return this.set(true)
      this.asking = true
    },
    confirmAge() {
      this.ok = true
      write(OK_KEY, true)
      this.asking = false
      this.set(true)
    },
    setMerge(v: boolean) {
      this.merge = v
      write(MERGE_KEY, v)
    },
    set(on: boolean) {
      if (this.on === on) return
      // colore e libreria cambiano mentre il contenuto è in dissolvenza
      softSwap(() => {
        this.on = on
        document.documentElement.classList.toggle('nsfw', on)
        useThemeStore().apply()
      })
      if (on) {
        alarm()
        stamp()
      }
    },
  },
})
