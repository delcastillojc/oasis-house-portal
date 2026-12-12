const cur = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })
const curCompact = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', notation: 'compact', maximumFractionDigits: 1 })
const num = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })
const numCompact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 })

export const peso = (n, compact = false) => (n == null || Number.isNaN(n) ? '—' : (compact ? curCompact : cur).format(n))
export const int = (n, compact = false) => (n == null || Number.isNaN(n) ? '—' : (compact ? numCompact : num).format(n))
export const pct = (n, digits = 1) => (n == null || Number.isNaN(n) ? '—' : `${(n * 100).toFixed(digits)}%`)
export const signedPct = (n, digits = 1) => (n == null ? '—' : `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(digits)}%`)
export const signedPts = (n, digits = 1) => (n == null ? '—' : `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(digits)} pts`)
export const days = (n) => (n == null || Number.isNaN(n) ? '—' : `${n.toFixed(1)} d`)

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
  a.click()
  URL.revokeObjectURL(url)
}
