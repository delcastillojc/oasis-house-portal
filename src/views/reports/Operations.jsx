import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { useApp } from '../../context/useApp'
import { ORGS } from '../../lib/constants'
import { hashFor } from '../../lib/nav'
import { fulfillmentStats, productPerformance, restockStats } from '../../services/analytics'
import { days, int, pct, peso } from '../../lib/format'
import { Badge, Card, KpiCard } from '../../components/ui'
import DataTable from '../../components/ui/DataTable'

const Link = ({ href, children }) => <a href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-700 hover:text-ink-900">{children}<ArrowRight className="size-3.5" aria-hidden /></a>

function BeverageOps() {
  const { cube, scope } = useApp()
  const r = useMemo(() => restockStats(cube, { ...scope, org: 'beverage' }), [cube, scope])
  const cols = [
    { key: 'name', label: 'Supplier', value: (x) => x.name },
    { key: 'ot', label: 'On time', align: 'right', value: (x) => x.onTimeRate, render: (x) => (x.onTimeRate == null ? '—' : <Badge tone={x.onTimeRate >= 0.9 ? 'good' : x.onTimeRate >= 0.8 ? 'warn' : 'bad'}>{pct(x.onTimeRate, 0)}</Badge>) },
    { key: 'lead', label: 'Lead time', align: 'right', value: (x) => x.avgLead, render: (x) => days(x.avgLead) },
    { key: 'spend', label: 'Spend', align: 'right', value: (x) => x.spend, render: (x) => peso(x.spend, true) },
    { key: 'open', label: 'Open', align: 'right', value: (x) => x.open, render: (x) => (x.delayed ? <span className="text-[#A32B2B]">{x.open} ({x.delayed} late)</span> : x.open) },
  ]
  return (
    <Card title="Beverage supplier restocking" subtitle="Which suppliers deliver on time, and what is still outstanding" actions={<Link href={hashFor('beverage', 'restocking')}>Open workspace</Link>}>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard compact label="Open orders" value={int(r.open.length)} />
        <KpiCard compact label="Delayed" value={int(r.delayed.length)} tone={r.delayed.length ? 'bad' : 'good'} />
        <KpiCard compact label="On-time rate" value={pct(r.onTimeRate, 0)} />
        <KpiCard compact label="Restock spend" value={peso(r.spend, true)} />
      </div>
      <DataTable columns={cols} rows={r.suppliers} rowKey={(x) => x.id} initialSort={{ key: 'spend', dir: 'desc' }} searchable={false} />
    </Card>
  )
}

function ClothingOps() {
  const { cube, scope } = useApp()
  const f = useMemo(() => fulfillmentStats(cube, { ...scope, org: 'clothing' }), [cube, scope])
  const cols = [
    { key: 'name', label: 'Warehouse', value: (w) => w.name },
    { key: 'orders', label: 'Orders', align: 'right', value: (w) => w.orders, render: (w) => int(w.orders) },
    { key: 'ot', label: 'On time', align: 'right', value: (w) => w.onTimeRate, render: (w) => (w.onTimeRate == null ? '—' : <Badge tone={w.onTimeRate >= 0.9 ? 'good' : w.onTimeRate >= 0.8 ? 'warn' : 'bad'}>{pct(w.onTimeRate, 0)}</Badge>) },
    { key: 'ship', label: 'Days to ship', align: 'right', value: (w) => w.avgShip, render: (w) => days(w.avgShip) },
    { key: 'open', label: 'Awaiting', align: 'right', value: (w) => w.open, render: (w) => (w.overdue ? <span className="text-[#A32B2B]">{w.open} ({w.overdue} late)</span> : w.open) },
  ]
  return (
    <Card title="Clothing order fulfillment" subtitle="Speed and SLA performance across WH Main, WH East and WH West" actions={<Link href={hashFor('clothing', 'fulfillment')}>Open workspace</Link>}>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard compact label="Orders" value={int(f.count)} />
        <KpiCard compact label="Shipped on time" value={pct(f.onTimeRate, 0)} />
        <KpiCard compact label="Avg days to ship" value={days(f.avgShip)} />
        <KpiCard compact label="Awaiting shipment" value={int(f.open)} tone={f.overdue ? 'bad' : 'neutral'} />
      </div>
      <DataTable columns={cols} rows={f.warehouses} rowKey={(w) => w.id} initialSort={{ key: 'orders', dir: 'desc' }} searchable={false} />
    </Card>
  )
}

function AccessoriesOps() {
  const { cube, scope } = useApp()
  const rows = useMemo(() => {
    const m = new Map()
    for (const p of productPerformance(cube, { ...scope, org: 'accessories' })) {
      const g = m.get(p.category) ?? { category: p.category, units: 0, onHand: 0, revenue: 0 }
      g.units += p.units; g.onHand += p.onHand; g.revenue += p.revenue
      m.set(p.category, g)
    }
    return [...m.values()].map((g) => ({ ...g, st: g.units + g.onHand ? g.units / (g.units + g.onHand) : 0 }))
  }, [cube, scope])
  const cols = [
    { key: 'category', label: 'Category', value: (g) => g.category },
    { key: 'units', label: 'Units sold', align: 'right', value: (g) => g.units, render: (g) => int(g.units) },
    { key: 'onHand', label: 'Units on hand', align: 'right', value: (g) => g.onHand, render: (g) => int(g.onHand) },
    { key: 'st', label: 'Sell-through', align: 'right', value: (g) => g.st, render: (g) => pct(g.st, 0) },
    { key: 'rev', label: 'Net sales', align: 'right', value: (g) => g.revenue, render: (g) => peso(g.revenue, true) },
  ]
  return (
    <Card title="Accessories sell-through" subtitle="Units sold ÷ (units sold + units on hand), by category" actions={<Link href={hashFor('accessories', 'catalog')}>Open workspace</Link>}>
      <DataTable columns={cols} rows={rows} rowKey={(g) => g.category} initialSort={{ key: 'st', dir: 'desc' }} searchable={false} />
    </Card>
  )
}

export default function Operations() {
  const { org } = useApp()
  return (
    <div className="space-y-4">
      {(org === 'all' || org === 'beverage') && <BeverageOps />}
      {(org === 'all' || org === 'clothing') && <ClothingOps />}
      {(org === 'all' || org === 'accessories') && <AccessoriesOps />}
      {org !== 'all' && <p className="text-[13px] text-ink-500">Switch to {ORGS.all.short} to compare operations across all organizations.</p>}
    </div>
  )
}
