import { useMemo, useState } from 'react'
import { useApp } from '../context/useApp'
import { ORGS } from '../lib/constants'
import { fulfillmentStats } from '../services/analytics'
import { dateLabel, days, int, pct, peso } from '../lib/format'
import { Badge, Card, Chip, KpiCard, PageHeader, SelectField } from '../components/ui'
import DataTable from '../components/ui/DataTable'

const STATUS_TONE = { Pending: 'neutral', Picking: 'info', Packed: 'info', Shipped: 'info', Delivered: 'good', Cancelled: 'neutral' }
const STATUS_COLOR = { Pending: '#B4C4C6', Picking: '#7FB4D6', Packed: '#3B6FD4', Shipped: '#7C5CD6', Delivered: '#2F9E6B', Cancelled: '#D6A3B4' }

function sla(o) {
  if (o.status === 'Cancelled') return { tone: 'neutral', text: 'Cancelled' }
  if (o.overdue) return { tone: 'bad', text: 'Past ship-by' }
  if (o.open) return { tone: 'neutral', text: 'In progress' }
  return o.onTime ? { tone: 'good', text: 'On time' } : { tone: 'warn', text: 'Shipped late' }
}

export default function Fulfillment() {
  const { cube, scope, periodText } = useApp()
  const [chip, setChip] = useState('all')
  const [wh, setWh] = useState('all')
  const f = useMemo(() => fulfillmentStats(cube, scope), [cube, scope])
  const total = f.byStatus.reduce((a, s) => a + s.count, 0)
  const rows = useMemo(() => f.orders.filter((o) => (chip === 'all' || o.status === chip) && (wh === 'all' || o.warehouseId === wh)), [f, chip, wh])

  const whCols = [
    { key: 'name', label: 'Warehouse', value: (w) => w.name, render: (w) => <div><p className="font-medium text-ink-900">{w.name}</p><p className="text-xs text-ink-500">{w.location}</p></div> },
    { key: 'orders', label: 'Orders', align: 'right', value: (w) => w.orders, render: (w) => int(w.orders) },
    { key: 'value', label: 'Order value', align: 'right', value: (w) => w.value, render: (w) => peso(w.value, true) },
    { key: 'ot', label: 'Shipped on time', align: 'right', value: (w) => w.onTimeRate, render: (w) => (w.onTimeRate == null ? '—' : <Badge tone={w.onTimeRate >= 0.9 ? 'good' : w.onTimeRate >= 0.8 ? 'warn' : 'bad'}>{pct(w.onTimeRate, 0)}</Badge>) },
    { key: 'ship', label: 'Avg days to ship', align: 'right', value: (w) => w.avgShip, render: (w) => days(w.avgShip) },
    { key: 'open', label: 'Awaiting shipment', align: 'right', value: (w) => w.open, render: (w) => (w.overdue ? <span className="text-[#A32B2B]">{w.open} ({w.overdue} overdue)</span> : w.open) },
  ]
  const cols = [
    { key: 'id', label: 'Order', value: (o) => o.id },
    { key: 'wh', label: 'Warehouse', value: (o) => o.warehouse },
    { key: 'channel', label: 'Channel', value: (o) => o.channel },
    { key: 'items', label: 'Items', align: 'right', value: (o) => o.items },
    { key: 'total', label: 'Total', align: 'right', value: (o) => o.total, render: (o) => peso(o.total) },
    { key: 'ordered', label: 'Ordered', value: (o) => o.orderedOn, render: (o) => dateLabel(o.orderedOn) },
    { key: 'shipBy', label: 'Ship by', value: (o) => o.shipBy, render: (o) => dateLabel(o.shipBy) },
    { key: 'shipped', label: 'Shipped', value: (o) => o.shippedOn, render: (o) => dateLabel(o.shippedOn) },
    { key: 'status', label: 'Status', value: (o) => o.status, render: (o) => <Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge> },
    { key: 'sla', label: 'Ship-by SLA', value: (o) => sla(o).text, render: (o) => <Badge tone={sla(o).tone}>{sla(o).text}</Badge> },
  ]

  return (
    <>
      <PageHeader title="Orders & fulfillment" subtitle={`${ORGS.clothing.name} · ${periodText}`} orgId="clothing" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <KpiCard compact label="Orders" value={int(f.count)} sub={`${peso(f.value, true)} order value`} />
        <KpiCard compact label="Shipped on time" value={pct(f.onTimeRate, 0)} tone={f.onTimeRate != null && f.onTimeRate < 0.85 ? 'warn' : 'good'} />
        <KpiCard compact label="Avg days to ship" value={days(f.avgShip)} />
        <KpiCard compact label="Awaiting shipment" value={int(f.open)} tone={f.overdue ? 'bad' : 'neutral'} sub={f.overdue ? `${f.overdue} past ship-by` : 'None overdue'} />
        <KpiCard compact label="Cancelled" value={pct(f.cancelRate)} sub="Of orders placed" />
      </div>

      <Card className="mt-4" title="Order pipeline" subtitle={`Where the ${int(total)} orders placed in this period stand today`}>
        <div className="flex h-3 overflow-hidden rounded-full bg-mist-100" role="img" aria-label="Orders by status">
          {f.byStatus.filter((s) => s.count).map((s) => <div key={s.status} style={{ width: `${(s.count / total) * 100}%`, background: STATUS_COLOR[s.status] }} title={`${s.status}: ${s.count}`} />)}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
          {f.byStatus.map((s) => (
            <li key={s.status} className="flex items-center gap-2 text-[13px]">
              <span className="size-2.5 rounded-sm" style={{ background: STATUS_COLOR[s.status] }} />
              <span className="text-ink-600">{s.status}</span>
              <span className="ml-auto font-medium tabular-nums text-ink-900">{int(s.count)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-4" title="Warehouse performance" subtitle="Fulfillment speed and SLA by location (awaiting shipment is current)">
        <DataTable columns={whCols} rows={f.warehouses} rowKey={(w) => w.id} initialSort={{ key: 'orders', dir: 'desc' }} searchable={false} />
      </Card>

      <Card className="mt-4" title="Orders" subtitle="Operational order records — customer details are managed inside the Clothing workspace">
        <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter orders by status">
          <Chip active={chip === 'all'} onClick={() => setChip('all')}>All</Chip>
          {f.byStatus.map((s) => <Chip key={s.status} active={chip === s.status} onClick={() => setChip(s.status)} count={s.count}>{s.status}</Chip>)}
        </div>
        <DataTable
          columns={cols} rows={rows} rowKey={(o) => o.id} initialSort={{ key: 'ordered', dir: 'desc' }} pageSize={10} searchPlaceholder="Search order, channel or warehouse…" exportName="oasis-clothing-orders"
          toolbar={<SelectField label="Warehouse" value={wh} onChange={setWh}><option value="all">All warehouses</option>{cube.warehouses.filter((w) => w.orgId === 'clothing').map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</SelectField>}
        />
      </Card>
    </>
  )
}
