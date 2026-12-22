import { ArrowDownRight, ArrowUpRight, ExternalLink, Minus } from 'lucide-react'
import { cx, signedPct, signedPts } from '../../lib/format'
import { ORGS } from '../../lib/constants'
import { orgAppUrl } from '../../lib/supabase'

export function Card({ title, subtitle, actions, children, className, bodyClassName }) {
  return (
    <section className={cx('rounded-2xl border border-mist-200 bg-white', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && <h3 className="font-display text-[16px] font-semibold text-ink-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-500">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cx('px-5 pb-5', !title && !actions && 'pt-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function PageHeader({ title, subtitle, actions, orgId }) {
  const liveAppUrl = orgId ? orgAppUrl(orgId) : null
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-semibold leading-tight text-ink-900">{title}</h1>
        {subtitle && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-500">
            {orgId && <span className="inline-block size-2.5 rounded-full" style={{ background: ORGS[orgId].color }} />}
            {subtitle}
          </p>
        )}
      </div>
      {(liveAppUrl || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {liveAppUrl && (
            <a
              href={liveAppUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-ink-800 px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-ink-700"
            >
              Open Live Org System
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          {actions}
        </div>
      )}
    </div>
  )
}

const TONES = {
  good: 'bg-[#E1F3EA] text-[#12683F]',
  warn: 'bg-[#FBF0D2] text-[#7A5600]',
  bad: 'bg-[#FBE4E2] text-[#A32B2B]',
  info: 'bg-[#E3EEF8] text-[#1F4E86]',
  neutral: 'bg-mist-100 text-ink-600',
}
export function Badge({ tone = 'neutral', children, className }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', TONES[tone], className)}>{children}</span>
}

export function OrgBadge({ orgId }) {
  const o = ORGS[orgId]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-ink-700">
      <span className="size-2 rounded-full" style={{ background: o.color }} />
      {o.short}
    </span>
  )
}

export function Segmented({ options, value, onChange, label, size = 'md' }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-mist-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-[10px] font-medium transition-colors', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
            value === o.value ? 'bg-white text-ink-900 shadow-[0_1px_2px_rgba(18,52,59,0.12)]' : 'text-ink-500 hover:text-ink-800')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SelectField({ label, value, onChange, children, inline = true, className }) {
  return (
    <label className={cx('flex items-center gap-2 text-[13px] text-ink-500', !inline && 'flex-col items-start gap-1', className)}>
      <span className="whitespace-nowrap">{label}</span>
      <select
        value={value} onChange={(e) => onChange(e.target.value)}
        className="h-9 min-w-0 rounded-lg border border-mist-300 bg-white px-2.5 text-[13px] font-medium text-ink-900 hover:border-ink-400"
      >
        {children}
      </select>
    </label>
  )
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="mb-5 flex gap-1 overflow-x-auto border-b border-mist-200">
      {tabs.map((t) => (
        <button
          key={t.id} role="tab" type="button" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
            value === t.id ? 'border-ink-800 text-ink-900' : 'border-transparent text-ink-500 hover:text-ink-800')}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children, count, color }) {
  return (
    <button
      type="button" aria-pressed={active} onClick={onClick}
      className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-medium transition-colors',
        active ? 'border-ink-800 bg-ink-800 text-white' : 'border-mist-300 bg-white text-ink-600 hover:border-ink-400')}
    >
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {children}
      {count != null && <span className={cx('tabular-nums text-xs', active ? 'text-white/70' : 'text-ink-400')}>{count}</span>}
    </button>
  )
}

export function Delta({ value, kind = 'pct', invert = false }) {
  if (value == null) return <span className="text-[13px] text-ink-400">No prior period</span>
  const flat = Math.abs(value) < 0.0005
  const good = invert ? value < 0 : value > 0
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cx('inline-flex items-center gap-0.5 text-[13px] font-medium tabular-nums', flat ? 'text-ink-500' : good ? 'text-[#12683F]' : 'text-[#A32B2B]')}>
      <Icon className="size-3.5" aria-hidden />
      {kind === 'pts' ? signedPts(value) : signedPct(value)}
    </span>
  )
}

const TONE_TEXT = { good: 'text-[#12683F]', warn: 'text-[#7A5600]', bad: 'text-[#A32B2B]', neutral: 'text-ink-900' }
export function KpiCard({ label, value, delta, deltaKind, invertDelta, sub, tone = 'neutral', compact }) {
  return (
    <div className={cx('rounded-2xl border border-mist-200 bg-white', compact ? 'px-4 py-3' : 'px-3.5 py-3 sm:px-5 sm:py-4')}>
      <p className="text-[13px] text-ink-500">{label}</p>
      <p className={cx('mt-1 font-display font-semibold leading-none tabular-nums', compact ? 'text-[24px]' : 'text-[24px] sm:text-[30px]', TONE_TEXT[tone])}>{value}</p>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 text-[13px] text-ink-500">
        {delta !== undefined && <Delta value={delta} kind={deltaKind} invert={invertDelta} />}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}

export function ProgressBar({ value, color = '#12343B', className }) {
  return (
    <div className={cx('h-1.5 overflow-hidden rounded-full bg-mist-100', className)}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  )
}

export function EmptyState({ title, body, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-mist-300 px-6 py-10 text-center">
      <p className="font-display text-[15px] font-semibold text-ink-800">{title}</p>
      {body && <p className="max-w-sm text-[13px] text-ink-500">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Button({ children, onClick, variant = 'secondary', icon: Icon, disabled, className, type = 'button' }) {
  return (
    <button
      type={type} onClick={onClick} disabled={disabled}
      className={cx('inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium transition-colors disabled:opacity-50',
        variant === 'primary' ? 'bg-ink-800 text-white hover:bg-ink-700' : 'border border-mist-300 bg-white text-ink-800 hover:border-ink-400', className)}
    >
      {Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </button>
  )
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-xl bg-mist-200/70', className)} />
}

export function RankList({ rows, valueFormat, color, empty = 'Nothing to rank for this scope.' }) {
  const max = Math.max(...rows.map((r) => r.value), 0)
  if (!rows.length) return <EmptyState title={empty} />
  return (
    <ol className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium text-ink-800">{r.label}</span>
            <span className="shrink-0 tabular-nums text-ink-600">{valueFormat(r.value)}</span>
          </div>
          <ProgressBar value={max ? r.value / max : 0} color={r.color ?? color} />
          {r.sub && <p className="mt-0.5 text-xs text-ink-400">{r.sub}</p>}
        </li>
      ))}
    </ol>
  )
}

export function SegmentedGroup({ by, setBy, n, setN }) {
  return (
    <>
      <Segmented label="Rank by" value={by} onChange={setBy} options={[{ value: 'revenue', label: 'Net sales' }, { value: 'units', label: 'Units' }, { value: 'profit', label: 'Gross profit' }]} />
      <Segmented label="List length" value={n} onChange={setN} options={[{ value: 5, label: 'Top 5' }, { value: 10, label: 'Top 10' }]} />
    </>
  )
}
