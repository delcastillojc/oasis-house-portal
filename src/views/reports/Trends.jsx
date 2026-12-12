import { useMemo } from 'react'
import { useApp } from '../../context/useApp'
import { scopedFacts, selectedMonths, summarize, pctDelta } from '../../services/analytics'
import { int, peso, pct } from '../../lib/format'
import { Card, Delta } from '../../components/ui'
import DataTable from '../../components/ui/DataTable'
import TrendCard from '../../components/TrendCard'

function groupByQuarter(facts) {
  const m = new Map()
  for (const f of facts) { if (!m.has(f.yq)) m.set(f.yq, []); m.get(f.yq).push(f) }
  return m
}

export default function Trends() {
  const { cube, scope } = useApp()
  const rows = useMemo(() => {
    const sel = groupByQuarter(scopedFacts(cube, scope, selectedMonths(cube, scope.period)))
    const all = groupByQuarter(scopedFacts(cube, scope, cube.monthKeys))
    const keys = [...sel.keys()].sort()
    return keys.map((yq) => {
      const s = summarize(sel.get(yq))
      const [y, q] = yq.split(' ')
      const prevQ = q === 'Q1' ? `${Number(y) - 1} Q4` : `${y} Q${Number(q[1]) - 1}`
      const prevY = `${Number(y) - 1} ${q}`
      const qoq = all.has(prevQ) ? pctDelta(s.revenue, summarize(all.get(prevQ)).revenue) : null
      const yoy = all.has(prevY) ? pctDelta(s.revenue, summarize(all.get(prevY)).revenue) : null
      return { yq, ...s, qoq, yoy }
    })
  }, [cube, scope])

  const columns = [
    { key: 'yq', label: 'Quarter', value: (r) => r.yq, render: (r) => <span className="font-medium text-ink-900">{r.yq}</span> },
    { key: 'revenue', label: 'Net sales', align: 'right', value: (r) => r.revenue, render: (r) => peso(r.revenue) },
    { key: 'qoq', label: 'vs prior quarter', align: 'right', value: (r) => r.qoq, render: (r) => <Delta value={r.qoq} /> },
    { key: 'yoy', label: 'vs same quarter last year', align: 'right', value: (r) => r.yoy, render: (r) => <Delta value={r.yoy} /> },
    { key: 'units', label: 'Units', align: 'right', value: (r) => r.units, render: (r) => int(r.units) },
    { key: 'profit', label: 'Gross profit', align: 'right', value: (r) => r.profit, render: (r) => peso(r.profit) },
    { key: 'margin', label: 'Margin', align: 'right', value: (r) => r.margin, render: (r) => pct(r.margin) },
  ]
  return (
    <div className="space-y-4">
      <TrendCard title="Monthly and quarterly trends" subtitle="Roll up from months to quarters, or split the trend by organization or category." height={340} />
      <Card title="Quarterly roll-up" subtitle="Quarter-over-quarter and year-over-year change use all available history, not just the selected period.">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.yq} initialSort={{ key: 'yq', dir: 'desc' }} pageSize={8} searchable={false} emptyTitle="No quarters in this selection" />
      </Card>
    </div>
  )
}
