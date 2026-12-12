import { useMemo, useState } from 'react'
import { useApp } from '../../context/useApp'
import { MEASURES } from '../../lib/constants'
import { groupComparison, trendSeries } from '../../services/analytics'
import { int, pct, peso } from '../../lib/format'
import { Card, Delta, EmptyState, SelectField } from '../../components/ui'
import DataTable from '../../components/ui/DataTable'
import TrendChart from '../../components/charts/TrendChart'

export default function Compare() {
  const { cube, scope, org } = useApp()
  const [measure, setMeasure] = useState('revenue')
  const cmp = useMemo(() => groupComparison(cube, scope), [cube, scope])
  const chart = useMemo(() => trendSeries(cube, scope, { granularity: 'quarter', split: 'auto', measure }), [cube, scope, measure])
  const noun = org === 'all' ? 'Organization' : 'Category'

  const columns = [
    { key: 'label', label: noun, value: (r) => r.label, render: (r) => <span className="inline-flex items-center gap-2 font-medium text-ink-900"><span className="size-2.5 rounded-full" style={{ background: r.color }} />{r.label}</span> },
    { key: 'revenue', label: 'Net sales', align: 'right', value: (r) => r.revenue, render: (r) => peso(r.revenue) },
    { key: 'share', label: 'Share', align: 'right', value: (r) => r.share, render: (r) => pct(r.share, 0) },
    { key: 'delta', label: 'vs prior period', align: 'right', value: (r) => r.delta, render: (r) => <Delta value={r.delta} /> },
    { key: 'units', label: 'Units', align: 'right', value: (r) => r.units, render: (r) => int(r.units) },
    { key: 'margin', label: 'Margin', align: 'right', value: (r) => r.margin, render: (r) => pct(r.margin) },
    { key: 'skus', label: 'SKUs', align: 'right', value: (r) => r.skus, render: (r) => int(r.skus) },
    { key: 'perSku', label: 'Sales per SKU', align: 'right', value: (r) => (r.skus ? r.revenue / r.skus : 0), render: (r) => peso(r.skus ? r.revenue / r.skus : 0, true) },
    { key: 'low', label: 'Low stock', align: 'right', value: (r) => r.low, render: (r) => int(r.low) },
    { key: 'out', label: 'Stock-outs', align: 'right', value: (r) => r.out, render: (r) => int(r.out) },
  ]

  return (
    <div className="space-y-4">
      <Card
        title={org === 'all' ? 'Organization comparison by quarter' : 'Category comparison by quarter'}
        subtitle="Side-by-side bars for each quarter in the selected period"
        actions={<SelectField label="Measure" value={measure} onChange={setMeasure}>{Object.entries(MEASURES).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}</SelectField>}
      >
        {chart.rows.length ? <TrendChart data={chart.rows} series={chart.series} variant="bar" kind={MEASURES[measure].kind} height={320} label="Quarterly comparison" /> : <EmptyState title="No sales in this selection" />}
      </Card>
      <Card title={org === 'all' ? 'Organization scorecard' : 'Category scorecard'} subtitle="Sales figures follow the period filter; SKU and stock columns are current.">
        <DataTable columns={columns} rows={cmp.rows} rowKey={(r) => r.key} initialSort={{ key: 'revenue', dir: 'desc' }} searchable={false} exportName={`oasis-${org}-comparison`} pageSize={12} />
      </Card>
    </div>
  )
}
