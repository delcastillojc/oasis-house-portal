import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMeasure, cx } from '../../lib/format'

const GRID = '#E3EBE9'
const TICK = { fill: '#5B7176', fontSize: 12 }

function ChartTooltip({ active, payload, label, kind, showTotal }) {
  if (!active || !payload?.length) return null
  const total = payload.reduce((a, p) => a + (Number(p.value) || 0), 0)
  return (
    <div className="min-w-40 rounded-xl border border-mist-200 bg-white px-3 py-2.5 text-[13px] shadow-[0_8px_24px_rgba(18,52,59,0.12)]">
      <p className="mb-1.5 font-medium text-ink-900">{label}</p>
      <ul className="space-y-1">
        {[...payload].reverse().map((p) => (
          <li key={p.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-600"><span className="size-2 rounded-full" style={{ background: p.color ?? p.stroke ?? p.fill }} />{p.name}</span>
            <span className="tabular-nums font-medium text-ink-900">{formatMeasure(kind, p.value, false)}</span>
          </li>
        ))}
      </ul>
      {showTotal && payload.length > 1 && kind !== 'percent' && (
        <p className="mt-1.5 flex justify-between border-t border-mist-100 pt-1.5 text-ink-600"><span>Total</span><span className="tabular-nums font-medium text-ink-900">{formatMeasure(kind, total, false)}</span></p>
      )}
    </div>
  )
}

/** variant: 'area' (stacked) | 'line' | 'bar' (grouped) | 'stacked-bar' */
export default function TrendChart({ data, series, variant = 'area', kind = 'currency', height = 300, label = 'Trend chart' }) {
  const stacked = variant === 'area' || variant === 'stacked-bar'
  const Chart = variant === 'line' ? LineChart : variant === 'area' ? AreaChart : BarChart
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-600">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</li>
        ))}
      </ul>
      <div role="img" aria-label={label} style={{ height }} className={cx('w-full')}>
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={20} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} width={kind === 'percent' ? 44 : 58} tickFormatter={(v) => formatMeasure(kind, v)} />
            <Tooltip content={<ChartTooltip kind={kind} showTotal={stacked} />} cursor={variant.includes('bar') ? { fill: 'rgba(18,52,59,0.05)' } : { stroke: '#9DB0B3' }} />
            {series.map((s) =>
              variant === 'line' ? <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.25} dot={false} activeDot={{ r: 4 }} />
              : variant === 'area' ? <Area key={s.key} type="monotone" stackId="1" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={1.5} fill={s.color} fillOpacity={0.55} />
              : <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={variant === 'stacked-bar' ? 'a' : undefined} radius={variant === 'stacked-bar' ? 0 : [4, 4, 0, 0]} maxBarSize={44} />,
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
