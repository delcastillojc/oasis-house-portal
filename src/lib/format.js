const cur = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })
const curCompact = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', notation: 'compact', maximumFractionDigits: 1 })
const num = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })
const numCompact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 })

// Numbers can arrive as numeric strings, null or NaN from live tables.
// Anything that is not a finite number becomes an em dash, never "NaN" or "Infinity".
const finite = (n) => {
  if (typeof n === 'number') return Number.isFinite(n) ? n : null
  if (typeof n === 'string' && n.trim() !== '') {
    const parsed = Number(n)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export const peso = (n, compact = false) => {
  const v = finite(n)
  return v == null ? '—' : (compact ? curCompact : cur).format(v)
}
export const int = (n, compact = false) => {
  const v = finite(n)
  return v == null ? '—' : (compact ? numCompact : num).format(v)
}
export const pct = (n, digits = 1) => {
  const v = finite(n)
  return v == null ? '—' : `${(v * 100).toFixed(digits)}%`
}
export const signedPct = (n, digits = 1) => {
  const v = finite(n)
  return v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(digits)}%`
}
export const signedPts = (n, digits = 1) => {
  const v = finite(n)
  return v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(digits)} pts`
}
export const days = (n) => {
  const v = finite(n)
  return v == null ? '—' : `${v.toFixed(1)} d`
}

export function formatMeasure(kind, value, compact = true) {
  if (kind === 'currency') return peso(value, compact)
  if (kind === 'percent') return pct(value)
  return int(value, compact)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ’${key.slice(2, 4)}`
export const dateLabel = (iso) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}` : '—')

export const cx = (...a) => a.filter(Boolean).join(' ')

export function downloadCsv(filename, columns, rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = columns.map((c) => esc(c.label)).join(',')
  const body = rows.map((r) => columns.map((c) => esc(c.value(r))).join(',')).join('\n')
  const blob = new Blob([`${head}\n${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke after the browser has started the download (Safari needs the delay).
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
