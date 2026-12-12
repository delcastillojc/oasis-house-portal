import { useMemo } from 'react'
import { useApp } from '../../context/useApp'
import { ORGS, ORG_IDS, STATUS_META } from '../../lib/constants'
import { scopedStock, stockSummary } from '../../services/analytics'
import { days, int, peso } from '../../lib/format'
import { Badge, Card, KpiCard, OrgBadge } from '../../components/ui'
import DataTable from '../../components/ui/DataTable'

const RANK = { out: 0, low: 1, ok: 2 }

export default function StockRisk() {
  const { cube, scope, org } = useApp()
  const rows = useMemo(() => scopedStock(cube, scope), [cube, scope])
  const s = stockSummary(rows)
  const atRisk = rows.filter((r) => r.status !== 'ok')
  const lost = rows.filter((r) => r.status === 'out').reduce((a, r) => a + r.monthlyDemand * r.price, 0)
  const withCover = rows.filter((r) => r.cover != null)
  const avgCover = withCover.length ? withCover.reduce((a, r) => a + r.cover, 0) / withCover.length : null

  const groups = (() => {
    const keyed = org === 'all' ? ORG_IDS.map((id) => ({ key: id, label: ORGS[id].short, color: ORGS[id].color, rows: rows.filter((r) => r.orgId === id) }))
      : [...new Set(rows.map((r) => r.category))].sort().map((c) => ({ key: c, label: c, color: ORGS[org].color, rows: rows.filter((r) => r.category === c) }))
    return keyed.map((g) => ({ ...g, ...stockSummary(g.rows) })).filter((g) => g.skus)
  })()

  const columns = [
    { key: 'name', label: 'Product', value: (r) => r.name, render: (r) => <div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500">{r.category}</p></div> },
    ...(org === 'all' ? [{ key: 'org', label: 'Organization', value: (r) => ORGS[r.orgId].short, render: (r) => <OrgBadge orgId={r.orgId} /> }] : []),
    { key: 'onHand', label: 'On hand', align: 'right', value: (r) => r.onHand, render: (r) => int(r.onHand) },
    { key: 'reorder', label: 'Reorder at', align: 'right', value: (r) => r.reorder, render: (r) => int(r.reorder) },
    { key: 'demand', label: 'Demand / month', align: 'right', value: (r) => r.monthlyDemand, render: (r) => int(r.monthlyDemand) },
    { key: 'cover', label: 'Days of cover', align: 'right', value: (r) => r.cover, render: (r) => (r.cover == null ? '—' : days(r.cover)) },
    { key: 'risk', label: 'Sales at risk / month', align: 'right', value: (r) => (r.status === 'out' ? r.monthlyDemand * r.price : 0), render: (r) => (r.status === 'out' ? peso(r.monthlyDemand * r.price, true) : '—') },
    { key: 'status', label: 'Status', value: (r) => RANK[r.status], render: (r) => <Badge tone={STATUS_META[r.status].tone}>{STATUS_META[r.status].label}</Badge> },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard compact label="Stock-outs" value={int(s.out)} tone={s.out ? 'bad' : 'good'} sub={`of ${s.skus} active SKUs`} />
        <KpiCard compact label="Low-stock alerts" value={int(s.low)} tone={s.low ? 'warn' : 'good'} />
        <KpiCard compact label="Sales at risk" value={peso(lost, true)} sub="Per month, from stock-outs" tone={lost ? 'bad' : 'neutral'} />
        <KpiCard compact label="Avg days of cover" value={days(avgCover)} sub="At last 3 months’ demand" />
      </div>
      <Card title={org === 'all' ? 'Stock health by organization' : 'Stock health by category'} subtitle="Share of active SKUs that are healthy, low or out of stock">
        <ul className="space-y-3.5">
          {groups.map((g) => (
            <li key={g.key}>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                <span className="inline-flex items-center gap-2 font-medium text-ink-900"><span className="size-2.5 rounded-full" style={{ background: g.color }} />{g.label}</span>
                <span className="tabular-nums text-ink-500">{g.ok} healthy · {g.low} low · {g.out} out</span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-mist-100" role="img" aria-label={`${g.label}: ${g.ok} healthy, ${g.low} low, ${g.out} out of stock`}>
                <div style={{ width: `${(g.ok / g.skus) * 100}%`, background: '#2F9E6B' }} />
                <div style={{ width: `${(g.low / g.skus) * 100}%`, background: '#E3A81C' }} />
                <div style={{ width: `${(g.out / g.skus) * 100}%`, background: '#D64545' }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="At-risk products" subtitle="Stock-outs first, then lowest cover">
        <DataTable columns={columns} rows={atRisk} rowKey={(r) => r.id} initialSort={{ key: 'status', dir: 'asc' }} pageSize={10} searchPlaceholder="Search at-risk products…" exportName={`oasis-${org}-at-risk-stock`} emptyTitle="No products at risk" emptyBody="Every SKU in this scope is above its reorder point." />
      </Card>
    </div>
  )
}
