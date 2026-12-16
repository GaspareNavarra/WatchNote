// numeri e date nella lingua dell'app
import { useI18n } from 'vue-i18n'

export function useFmt() {
  const { locale } = useI18n({ useScope: 'global' })
  const tag = () => (locale.value === 'en' ? 'en-GB' : 'it-IT')
  return {
    num: (n: number) => n.toLocaleString(tag()),
    date: (t: number) => new Date(t).toLocaleDateString(tag(), { day: 'numeric', month: 'short', year: 'numeric' }),
    day: (t: number) => new Date(t).toLocaleDateString(tag(), { day: 'numeric', month: 'long' }),
    month: (y: number, m: number) => new Date(y, m, 1).toLocaleDateString(tag(), { month: 'long', year: 'numeric' }),
    monthName: (m: number) => new Date(2000, m, 1).toLocaleDateString(tag(), { month: 'long' }),
    monthShort: (m: number) => new Date(2000, m, 1).toLocaleDateString(tag(), { month: 'short' }).replace('.', ''),
  }
}
