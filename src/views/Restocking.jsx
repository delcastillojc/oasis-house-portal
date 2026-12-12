import { useMemo, useState } from 'react'
import { useApp } from '../context/useApp'
import { ORGS } from '../lib/constants'
import { restockStats, scopedStock } from '../services/analytics'
import { dateLabel, days, int, pct, peso } from '../lib/format'
import { Badge, Card, Chip, EmptyState, KpiCard, PageHeader } from '../components/ui'
import DataTable from '../components/ui/DataTable'

const STATUS_TONE = { Pending: 'neutral', 'In transit': 'info', Received: 'good', Delayed: 'bad', Cancelled: 'neutral' }

export default function Restocking() {
  const { cube, scope, periodText } = useApp()
  const [chip, setChip] = useState('all')
  const r = useMemo(() => restockStats(cube, scope), [cube, scope])
  const needs = useMemo(() => {
    const openProducts = new Set(r.open.map((o) => o.productId))
    return scopedStock(cube, scope).filter((s) => s.status !== 'ok' && !openProducts.has(s.id)).sort((a, b) => (a.status === 'out' ? -1 : 1) - (b.status === 'out' ? -1 : 1) || b.monthlyDemand - a.monthlyDemand)
  }, [cube, scope, r])

  const orders = useMemo(() => {
    const map = new Map()
    for (const o of [...r.open, ...r.orders]) map.set(o.id, o)
    return [...map.values()].filter((o) => (chip === 'all' ? true : chip === 'open' ? o.open : chip === 'delayed' ? o.delayed : o.status === 'Received'))
  }, [r, chip])

  const supplierCols = [
    { key: 'name', label: 'Supplier', value: (x) => x.name, render: (x) => <div><p className="font-medium text-ink-900">{x.name}</p><p className="text-xs text-ink-500">{x.products} products · {x.leadTime}d standard lead time</p></div> },
    { key: 'orders', label: 'Orders', align: 'right', value: (x) => x.orders, render: (x) => int(x.orders) },
    { key: 'onTime', label: 'On-time rate', align: 'right', value: (x) => x.onTimeRate, render: (x) => (x.onTimeRate == null ? '—' : <Badge tone={x.onTimeRate >= 0.9 ? 'good' : x.onTimeRate >= 0.8 ? 'warn' : 'bad'}>{pct(x.onTimeRate, 0)}</Badge>) },
    { key: 'lead', label: 'Avg lead time', align: 'right', value: (x) => x.avgLead, render: (x) => days(x.avgLead) },
    { key: 'spend', label: 'Spend', align: 'right', value: (x) => x.spend, render: (x) => peso(x.spend, true) },
    { key: 'open', label: 'Open orders', align: 'right', value: (x) => x.open, render: (x) => (x.delayed ? <span className="text-[#A32B2B]">{x.open} ({x.delayed} late)</span> : x.open) },
  ]
  const orderCols = [
    { key: 'id', label: 'Order', value: (o) => o.id },
    { key: 'supplier', label: 'Supplier', value: (o) => o.supplierName },
    { key: 'product', label: 'Product', value: (o) => o.productName },
    { key: 'qty', label: 'Qty', align: 'right', value: (o) => o.qty, render: (o) => int(o.qty) },
    { key: 'value', label: 'Value', align: 'right', value: (o) => o.value, render: (o) => peso(o.value) },
    { key: 'ordered', label: 'Ordered', value: (o) => o.orderedOn, render: (o) => dateLabel(o.orderedOn) },
    { key: 'expected', label: 'Expected', value: (o) => o.expectedOn, render: (o) => dateLabel(o.expectedOn) },
    { key: 'received', label: 'Received', value: (o) => o.receivedOn, render: (o) => dateLabel(o.receivedOn) },
    { key: 'status', label: 'Status', value: (o) => o.status, render: (o) => <Badge tone={STATUS_TONE[o.status]}>{o.delayed ? `Delayed ${o.daysOverdue}d` : o.status}</Badge> },
  ]

  return (
    <>
      <PageHeader title="Suppliers & restocking" subtitle={`${ORGS.beverage.name} · ${periodText}`} orgId="beverage" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <KpiCard compact label="Open orders" value={int(r.open.length)} sub="All periods" />
        <KpiCard compact label="Delayed" value={int(r.delayed.length)} tone={r.delayed.length ? 'bad' : 'good'} sub="Past expected date" />
        <KpiCard compact label="Supplier on-time rate" value={pct(r.onTimeRate, 0)} tone={r.onTimeRate != null && r.onTimeRate < 0.85 ? 'warn' : 'good'} />
        <KpiCard compact label="Avg lead time" value={days(r.avgLead)} />
        <KpiCard compact label="Restock spend" value={peso(r.spend, true)} sub={`${r.orders.length} orders placed`} />
      </div>

      <div className="mt-4 grid gap-4 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Supplier scorecard" subtitle="Delivery performance for orders placed in the selected period">
          <DataTable columns={supplierCols} rows={r.suppliers} rowKey={(x) => x.id} initialSort={{ key: 'spend', dir: 'desc' }} pageSize={8} searchable={false} />
        </Card>
        <Card title="Needs a restock order" subtitle="Low or out of stock, with no open order">
          {needs.length === 0 ? <EmptyState title="Every at-risk product has an order" /> : (
            <ul className="divide-y divide-mist-100">
              {needs.slice(0, 7).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink-900">{s.name}</p>
                    <p className="text-xs text-ink-500">{s.supplier ?? 'No supplier'} · {int(s.onHand)} on hand · reorder at {int(s.reorder)}</p>
                  </div>
                  <Badge tone={s.status === 'out' ? 'bad' : 'warn'}>{s.status === 'out' ? 'Stock-out' : 'Low'}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4" title="Restock orders" subtitle="Open orders from any period plus orders placed in the selected period">
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter orders">
          {[['all', 'All'], ['open', 'Open'], ['delayed', 'Delayed'], ['received', 'Received']].map(([id, label]) => (
            <Chip key={id} active={chip === id} onClick={() => setChip(id)}>{label}</Chip>
          ))}
        </div>
        <DataTable columns={orderCols} rows={orders} rowKey={(o) => o.id} initialSort={{ key: 'ordered', dir: 'desc' }} pageSize={10} searchPlaceholder="Search supplier, product or order…" exportName="oasis-beverage-restock-orders" />
      </Card>
    </>
  )
}
