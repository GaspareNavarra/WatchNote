import { defineStore } from 'pinia'
import { supabase } from '../lib/supabase'
import type { ProfileRow } from '../types/database'
import { useAuthStore } from './auth'
import { i18n } from '../i18n'

const AVATAR_BUCKET = 'avatars'

export const useProfileStore = defineStore('profile', {
  state: () => ({
    profile: null as ProfileRow | null,
    loading: false,
    uploading: false,
    error: null as string | null,
  }),
  getters: {
    isAdmin: (state) => state.profile?.is_admin ?? false,
  },
  actions: {
    async fetchProfile() {
      const auth = useAuthStore()
      if (!auth.user) return
      this.loading = true
      this.error = null
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', auth.user.id)
        .maybeSingle()
      if (error) {
        this.error = error.message
        this.loading = false
        return
      }
      if (data) {
        this.profile = data
      } else {
        const { data: created, error: insertError } = await supabase
          .from('profiles')
          .insert({ id: auth.user.id })
          .select()
          .single()
        if (insertError) {
          this.error = insertError.message
        } else {
          this.profile = created
        }
      }
      this.loading = false
    },

    async updateProfile(
      patch: Partial<Pick<ProfileRow, 'nickname' | 'bio' | 'avatar_url' | 'banner' | 'banner_img' | 'achievements' | 'wrapped'>>
    ) {
      const auth = useAuthStore()
      if (!auth.user) throw new Error('Not authenticated')
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', auth.user.id)
        .select()
        .single()
      if (error) {
        if (error.code === '23505') {
          throw new Error(i18n.global.t('settings.account.nicknameTaken'))
        }
        throw error
      }
      this.profile = data
      return data
    },

    /** carica un'immagine nella cartella dell'utente (avatar o sfondo) e ne restituisce l'indirizzo pubblico */
    async uploadImage(kind: 'avatar' | 'banner', file: Blob) {
      const auth = useAuthStore()
      if (!auth.user) throw new Error('Not authenticated')
      const path = `${auth.user.id}/${kind}`
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' })
      if (uploadError) throw uploadError
      const { data: publicUrlData } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path)
      return `${publicUrlData.publicUrl}?v=${Date.now()}`
    },

    async uploadAvatar(file: Blob) {
      this.uploading = true
      try {
        const avatarUrl = await this.uploadImage('avatar', file)
        await this.updateProfile({ avatar_url: avatarUrl })
        return avatarUrl
      } finally {
        this.uploading = false
      }
    },

    /** toglie l'immagine del profilo (il file resta nel bucket, viene sovrascritto alla prossima) */
    async removeAvatar() {
      await this.updateProfile({ avatar_url: null })
    },
  },
})
