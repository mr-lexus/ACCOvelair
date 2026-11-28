import { locale, vt } from '../i18n'
const unavailable = '—'

export function measure(value: number | null | undefined, decimals = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return unavailable
  const formatted = value.toFixed(decimals)
  return locale.value === 'ru' ? formatted.replace('.', ',') : formatted
}

export function lapTime(ms: number | null | undefined) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return unavailable
  const t = Math.floor(ms)
  const minutes = Math.floor(t / 60_000)
  const seconds = String(Math.floor(t / 1000) % 60).padStart(2, '0')
  const fraction = String(t % 1000).padStart(3, '0')
  return minutes + ':' + seconds + '.' + fraction
}

export function sessionTime(ms: number | null | undefined) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return unavailable
  const seconds = Math.ceil(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0')
  const remainder = String(seconds % 60).padStart(2, '0')
  return (hours ? hours + ':' : '') + minutes + ':' + remainder
}

export function interval(ms: number | null | undefined, signed = false) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return unavailable
  const prefix = ms < 0 ? '−' : signed && ms > 0 ? '+' : ''
  return prefix + measure(Math.abs(ms) / 1000, 3) + ' ' + vt('с')
}

export function ratio(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}
