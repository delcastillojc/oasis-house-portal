import { useMemo, useState } from 'react'
import { useApp } from '../context/useApp'
import { ORGS, STATUS_META } from '../lib/constants'
import { scopedStock, stockSummary } from '../services/analytics'
import { int, peso, pct, days } from '../lib/format'
import { Badge, Card, Chip, KpiCard, OrgBadge, PageHeader } from '../components/ui'
import DataTable from '../components/ui/DataTable'

const RANK = { out: 0, low: 1, ok: 2 }
const WH_TONE = { out: 'text-[#A32B2B] font-semibold', low: 'text-[#7A5600] font-semibold', ok: '' }

export default function Catalog() {
  const { cube, scope, org, periodText } = useApp()
  const [status, setStatus] = useState('all')
  const rows = useMemo(() => scopedStock(cube, scope), [cube, scope])
  const s = useMemo(() => stockSummary(rows), [rows])
  const filtered = useMemo(() => rows.filter((r) => status === 'all' || r.status === status), [rows, status])
  const warehouses = useMemo(() => (org === 'clothing' ? cube.warehouses.filter((w) => w.orgId === 'clothing') : []), [cube, org])

  const columns = useMemo(() => [
    { key: 'name', label: 'Product', value: (r) => r.name, render: (r) => <div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500">{r.sku}</p></div> },
    ...(org === 'all' ? [{ key: 'org', label: 'Organization', value: (r) => ORGS[r.orgId].short, render: (r) => <OrgBadge orgId={r.orgId} /> }] : []),
    { key: 'category', label: 'Category', value: (r) => r.category, render: (r) => <div>{r.category}<p className="text-xs text-ink-500">{r.department}</p></div> },
    ...(org === 'beverage' ? [{ key: 'supplier', label: 'Supplier', value: (r) => r.supplier }] : []),
    { key: 'price', label: 'Price', align: 'right', value: (r) => r.price, render: (r) => peso(r.price) },
    { key: 'margin', label: 'Margin', align: 'right', value: (r) => (r.price ? (r.price - r.cost) / r.price : 0), render: (r) => pct(r.price ? (r.price - r.cost) / r.price : 0, 0) },
    ...warehouses.map((w) => ({
      key: w.id, label: w.name, align: 'right', value: (r) => r.byWarehouse.find((b) => b.id === w.id)?.onHand ?? 0,
      render: (r) => { const b = r.byWarehouse.find((x) => x.id === w.id); return <span className={WH_TONE[b?.status ?? 'ok']} title={b ? `Reorder at ${b.reorder}` : ''}>{int(b?.onHand ?? 0)}</span> },
    })),
    { key: 'onHand', label: 'On hand', align: 'right', value: (r) => r.onHand, render: (r) => int(r.onHand) },
    { key: 'reorder', label: 'Reorder at', align: 'right', value: (r) => r.reorder, render: (r) => int(r.reorder) },
    { key: 'cover', label: 'Days of cover', align: 'right', value: (r) => r.cover, render: (r) => (r.cover == null ? '—' : days(r.cover)) },
    { key: 'status', label: 'Status', value: (r) => RANK[r.status], render: (r) => <Badge tone={STATUS_META[r.status].tone}>{STATUS_META[r.status].label}</Badge> },
  ], [org, warehouses])

  return (
    <>
      <PageHeader title="Catalog & stock" subtitle={`${org === 'all' ? 'All organizations' : ORGS[org].name} · stock is current, not period-based`} orgId={org === 'all' ? undefined : org} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard compact label="Active SKUs" value={int(s.skus)} sub={`${s.ok} healthy`} />
        <KpiCard compact label="Units on hand" value={int(rows.reduce((a, r) => a + r.onHand, 0), true)} />
        <KpiCard compact label="Stock value at cost" value={peso(rows.reduce((a, r) => a + r.onHand * r.cost, 0), true)} />
        <KpiCard compact label="Open alerts" value={int(s.alerts)} tone={s.alerts ? 'warn' : 'good'} sub={`${s.low} low · ${s.out} out`} />
      </div>
      <Card className="mt-4" title="Products" subtitle={`Sales figures elsewhere follow the ${periodText} period; this table shows live inventory.`}>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter by stock status">
          <Chip active={status === 'all'} onClick={() => setStatus('all')} count={s.skus}>All</Chip>
          <Chip active={status === 'out'} onClick={() => setStatus('out')} count={s.out}>Stock-outs</Chip>
          <Chip active={status === 'low'} onClick={() => setStatus('low')} count={s.low}>Low stock</Chip>
          <Chip active={status === 'ok'} onClick={() => setStatus('ok')} count={s.ok}>Healthy</Chip>
        </div>
        <DataTable columns={columns} rows={filtered} rowKey={(r) => r.id} initialSort={{ key: 'status', dir: 'asc' }} pageSize={12} searchPlaceholder="Search name, SKU or category…" exportName={`oasis-${org}-stock`} emptyTitle="No products match" emptyBody="Change the status chip, search, or category filter." />
        {org === 'clothing' && <p className="mt-3 text-xs text-ink-500">Warehouse columns show units on hand per location; amber and red mark locations at or below their own reorder point.</p>}
      </Card>
    </>
  )
}
