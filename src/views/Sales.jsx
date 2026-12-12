import { useMemo } from 'react'
import { useApp } from '../context/useApp'
import { ORGS } from '../lib/constants'
import { kpis, pctDelta, productPerformance } from '../services/analytics'
import { int, pct, peso } from '../lib/format'
import { Card, Delta, KpiCard, OrgBadge, PageHeader, RankList } from '../components/ui'
import DataTable from '../components/ui/DataTable'
import TrendCard from '../components/TrendCard'

export default function Sales() {
  const { cube, scope, org, periodText } = useApp()
  const k = useMemo(() => kpis(cube, scope), [cube, scope])
  const perf = useMemo(() => productPerformance(cube, scope), [cube, scope])
  const cats = useMemo(() => {
    const m = new Map()
    for (const p of perf) m.set(p.category, (m.get(p.category) ?? 0) + p.revenue)
    return [...m].map(([name, value]) => ({ key: name, label: name, value })).sort((a, b) => b.value - a.value)
  }, [perf])

  const columns = useMemo(() => [
    { key: 'name', label: 'Product', value: (r) => r.name, render: (r) => <div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500">{r.sku}</p></div> },
    ...(org === 'all' ? [{ key: 'org', label: 'Organization', value: (r) => ORGS[r.orgId].short, render: (r) => <OrgBadge orgId={r.orgId} /> }] : []),
    { key: 'category', label: 'Category', value: (r) => r.category },
    { key: 'units', label: 'Units', align: 'right', value: (r) => r.units, render: (r) => int(r.units) },
    { key: 'revenue', label: 'Net sales', align: 'right', value: (r) => r.revenue, render: (r) => peso(r.revenue) },
    { key: 'margin', label: 'Margin', align: 'right', value: (r) => r.margin, render: (r) => pct(r.margin) },
    { key: 'share', label: 'Share', align: 'right', value: (r) => r.share, render: (r) => pct(r.share) },
    { key: 'delta', label: 'Units vs prior', align: 'right', value: (r) => r.unitsDelta, render: (r) => <Delta value={r.unitsDelta} /> },
  ], [org])

  return (
    <>
      <PageHeader title="Sales" subtitle={`${org === 'all' ? 'All organizations' : ORGS[org].name} · ${periodText}`} orgId={org === 'all' ? undefined : org} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="Net sales" value={peso(k.cur.revenue, true)} delta={k.prev ? pctDelta(k.cur.revenue, k.prev.revenue) : null} sub={k.prev ? 'vs prior period' : ''} />
        <KpiCard label="Units sold" value={int(k.cur.units)} delta={k.prev ? pctDelta(k.cur.units, k.prev.units) : null} sub={k.prev ? 'vs prior period' : ''} />
        <KpiCard label="Gross profit" value={peso(k.cur.profit, true)} delta={k.prev ? pctDelta(k.cur.profit, k.prev.profit) : null} sub={k.prev ? 'vs prior period' : ''} />
        <KpiCard label="Avg selling price" value={peso(k.cur.units ? k.cur.revenue / k.cur.units : null)} sub={`${pct(k.cur.margin)} gross margin`} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <TrendCard title="Sales over time" subtitle={periodText} />
        <Card title="Sales by category" subtitle="Net sales in the selected period"><RankList rows={cats.slice(0, 8)} valueFormat={(v) => peso(v, true)} color={org === 'all' ? '#12343B' : ORGS[org].color} /></Card>
      </div>
      <Card title="Product sales" subtitle="Sort any column, search by name, SKU or category, or export the result." className="mt-4">
        <DataTable columns={columns} rows={perf} rowKey={(r) => r.id} initialSort={{ key: 'revenue', dir: 'desc' }} pageSize={12} searchPlaceholder="Search products…" exportName="oasis-product-sales" />
      </Card>
    </>
  )
}
