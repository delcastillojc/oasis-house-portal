import { ORGS, ORG_IDS, PALETTE } from '../lib/constants'
import { pct, peso, int, days as fmtDays, monthLabel } from '../lib/format'

const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0)
const diffDays = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000)
const group = (arr, f) => {
  const m = new Map()
  for (const x of arr) {
    const k = f(x)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(x)
  }
  return m
}

/* ---------------------------------------------------------------- cube build */

export function buildCube(raw, asOf, report) {
  const byId = (rows) => new Map(rows.map((r) => [r.id, r]))
  const depts = byId(raw.departments)
  const cats = byId(raw.categories)
  const whs = byId(raw.warehouses)
  const sups = byId(raw.suppliers)

  const products = raw.products.map((p) => {
    const c = cats.get(p.category_id)
    return {
      id: p.id, orgId: p.org_id, sku: p.sku, name: p.name, categoryId: p.category_id,
      category: c?.name ?? 'Uncategorized', department: depts.get(c?.department_id)?.name ?? 'Unassigned',
      supplierId: p.supplier_id, supplier: sups.get(p.supplier_id)?.name ?? null,
      price: Number(p.unit_price), cost: Number(p.unit_cost), active: p.is_active !== false,
    }
  })
  const productsById = new Map(products.map((p) => [p.id, p]))

  const facts = []
  for (const s of raw.fact_sales) {
    const p = productsById.get(s.product_id)
    if (!p) continue
    const monthKey = String(s.date_key).slice(0, 7)
    const year = Number(monthKey.slice(0, 4))
    const quarter = Math.ceil(Number(monthKey.slice(5, 7)) / 3)
    facts.push({
      orgId: p.orgId, productId: p.id, productName: p.name, category: p.category, categoryId: p.categoryId,
      department: p.department, monthKey, year, quarter, yq: `${year} Q${quarter}`,
      units: Number(s.units_sold), revenue: Number(s.net_sales), cost: Number(s.cost_of_sales),
    })
  }
  const monthKeys = [...new Set(facts.map((f) => f.monthKey))].sort()
  const years = [...new Set(facts.map((f) => f.year))].sort()

  // Demand over the last three months → days of cover.
  const recent = new Set(monthKeys.slice(-3))
  const demand = new Map()
  for (const f of facts) if (recent.has(f.monthKey)) demand.set(f.productId, (demand.get(f.productId) ?? 0) + f.units / 3)

  const invBy = group(raw.inventory, (r) => r.product_id)
  const stock = products.filter((p) => p.active).map((p) => {
    const rows = invBy.get(p.id) ?? []
    const onHand = sum(rows, (r) => Number(r.on_hand))
    const reorder = sum(rows, (r) => Number(r.reorder_point))
    const status = onHand <= 0 ? 'out' : onHand <= reorder ? 'low' : 'ok'
    const monthlyDemand = demand.get(p.id) ?? 0
    return {
      ...p, onHand, reorder, status, monthlyDemand,
      cover: monthlyDemand > 0 ? onHand / (monthlyDemand / 30) : null,
      byWarehouse: rows.map((r) => ({
        id: r.warehouse_id, name: whs.get(r.warehouse_id)?.name ?? r.warehouse_id, onHand: Number(r.on_hand), reorder: Number(r.reorder_point),
        status: Number(r.on_hand) <= 0 ? 'out' : Number(r.on_hand) <= Number(r.reorder_point) ? 'low' : 'ok',
      })),
    }
  })

  const restocks = raw.restock_orders.map((r) => {
    const p = productsById.get(r.product_id)
    const open = r.status !== 'Received' && r.status !== 'Cancelled'
    const delayed = open && r.expected_on < asOf
    return {
      id: r.id, orgId: r.org_id, supplierId: r.supplier_id, supplierName: sups.get(r.supplier_id)?.name ?? r.supplier_id,
      productId: r.product_id, productName: p?.name ?? r.product_id, categoryId: p?.categoryId, qty: Number(r.qty), unitCost: Number(r.unit_cost),
      value: Number(r.qty) * Number(r.unit_cost), status: delayed ? 'Delayed' : r.status, open, delayed,
      orderedOn: r.ordered_on, expectedOn: r.expected_on, receivedOn: r.received_on, monthKey: r.ordered_on.slice(0, 7),
      leadDays: r.received_on ? diffDays(r.ordered_on, r.received_on) : null,
      onTime: r.received_on ? r.received_on <= r.expected_on : null,
      daysOverdue: delayed ? diffDays(r.expected_on, asOf) : 0,
    }
  })

  const orders = raw.fulfillment_orders.map((o) => {
    const open = ['Pending', 'Picking', 'Packed'].includes(o.status)
    return {
      id: o.id, orgId: o.org_id, warehouseId: o.warehouse_id, warehouse: whs.get(o.warehouse_id)?.name ?? o.warehouse_id,
      channel: o.channel ?? '—', items: Number(o.items), total: Number(o.order_total), status: o.status, open,
      overdue: open && o.ship_by < asOf, orderedOn: o.ordered_on, shipBy: o.ship_by, shippedOn: o.shipped_on, deliveredOn: o.delivered_on,
      monthKey: o.ordered_on.slice(0, 7), shipDays: o.shipped_on ? diffDays(o.ordered_on, o.shipped_on) : null,
      onTime: o.shipped_on ? o.shipped_on <= o.ship_by : null,
    }
  })

  const warehouses = raw.warehouses.map((w) => ({ id: w.id, orgId: w.org_id, name: w.name, location: w.location }))
  const categories = raw.categories.map((c) => ({ id: c.id, orgId: c.org_id, name: c.name, department: depts.get(c.department_id)?.name }))
  const suppliers = raw.suppliers.map((s) => ({ id: s.id, orgId: s.org_id, name: s.name, leadTime: Number(s.lead_time_days) }))
  return { asOf, report, products, productsById, facts, monthKeys, years, stock, restocks, orders, warehouses, categories, suppliers }
}

/* ------------------------------------------------------------ dimensions/OLAP */

const orgOf = (id) => ORGS[id] ?? ORGS.all

export const DIMENSIONS = {
  org: { label: 'Organization', get: (f) => orgOf(f.orgId).short },
  department: { label: 'Department', get: (f) => f.department },
  category: { label: 'Category', get: (f) => f.category },
  product: { label: 'Product', get: (f) => f.productName },
  year: { label: 'Year', get: (f) => String(f.year), time: true },
  quarter: { label: 'Quarter', get: (f) => f.yq, time: true },
  month: { label: 'Month', get: (f) => f.monthKey, time: true },
}
export const HIERARCHIES = {
  product: { label: 'Product hierarchy', levels: ['org', 'department', 'category', 'product'] },
  time: { label: 'Time hierarchy', levels: ['year', 'quarter', 'month'] },
}
export const dimLabelFor = (dim, key) => (dim === 'month' ? monthLabel(key) : key)

export const emptyAgg = () => ({ revenue: 0, cost: 0, units: 0 })
const addTo = (a, f) => { a.revenue += f.revenue; a.cost += f.cost; a.units += f.units; return a }
export const summarize = (facts) => {
  const a = emptyAgg()
  for (const f of facts) addTo(a, f)
  return withDerived(a)
}
export const withDerived = (a) => ({ ...a, profit: a.revenue - a.cost, margin: a.revenue ? (a.revenue - a.cost) / a.revenue : 0 })
export const measureOf = (a, m) => (m === 'margin' ? (a.revenue ? (a.revenue - a.cost) / a.revenue : 0) : m === 'profit' ? a.revenue - a.cost : a[m])

/* ------------------------------------------------------------------- scope */

export function selectedMonths(cube, period) {
  return cube.monthKeys.filter((k) => (period.year === 'all' || k.startsWith(String(period.year))) && (period.quarter === 'all' || Math.ceil(Number(k.slice(5, 7)) / 3) === Number(period.quarter)))
}
export function priorMonths(cube, period) {
  if (period.year === 'all') return null
  const sel = selectedMonths(cube, period)
  if (!sel.length) return null
  const start = cube.monthKeys.indexOf(sel[0])
  if (start - sel.length < 0) return null
  return cube.monthKeys.slice(start - sel.length, start)
}
export const periodLabel = (period) => `${period.year === 'all' ? 'All years' : period.year}${period.quarter === 'all' ? '' : ` · Q${period.quarter}`}`

const inScope = (x, scope) => (scope.org === 'all' || x.orgId === scope.org) && (scope.category === 'all' || x.categoryId === scope.category)
export const scopedFacts = (cube, scope, months) => {
  const set = new Set(months)
  return cube.facts.filter((f) => set.has(f.monthKey) && inScope(f, scope))
}
export const scopedStock = (cube, scope) => cube.stock.filter((s) => inScope(s, scope))

export function stockSummary(rows) {
  const low = rows.filter((r) => r.status === 'low').length
  const out = rows.filter((r) => r.status === 'out').length
  return { skus: rows.length, low, out, ok: rows.length - low - out, alerts: low + out }
}

export function kpis(cube, scope) {
  const cur = summarize(scopedFacts(cube, scope, selectedMonths(cube, scope.period)))
  const pm = priorMonths(cube, scope.period)
  const prev = pm ? summarize(scopedFacts(cube, scope, pm)) : null
  return { cur, prev, stock: stockSummary(scopedStock(cube, scope)) }
}
export const pctDelta = (cur, prev) => (prev ? (cur - prev) / Math.abs(prev) : null)

/* ------------------------------------------------------------------ trends */

const seriesColor = (i) => PALETTE[i % PALETTE.length]

export function trendSeries(cube, scope, { granularity = 'month', split = 'auto', measure = 'revenue' } = {}) {
  const facts = scopedFacts(cube, scope, selectedMonths(cube, scope.period))
  const mode = split === 'auto' ? (scope.org === 'all' ? 'org' : 'category') : split
  const periodOf = granularity === 'quarter' ? (f) => f.yq : (f) => f.monthKey
  const keyOf = mode === 'org' ? (f) => f.orgId : mode === 'category' ? (f) => f.category : () => 'total'
  const seriesKeys = [...new Set(facts.map(keyOf))].sort()
  if (mode === 'org') seriesKeys.sort((a, b) => ORG_IDS.indexOf(a) - ORG_IDS.indexOf(b))
  const series = seriesKeys.map((k, i) => ({
    key: k, label: mode === 'org' ? orgOf(k).short : mode === 'total' ? measureLabelFallback(measure) : k,
    color: mode === 'org' ? orgOf(k).color : mode === 'total' ? orgOf(scope.org).color : seriesColor(i),
  }))
  const periods = [...new Set(facts.map(periodOf))].sort()
  const cell = new Map()
  for (const f of facts) {
    const id = `${periodOf(f)}|${keyOf(f)}`
    if (!cell.has(id)) cell.set(id, emptyAgg())
    addTo(cell.get(id), f)
  }
  const rows = periods.map((p) => {
    const row = { period: p, label: granularity === 'quarter' ? p : monthLabel(p) }
    for (const s of series) { const a = cell.get(`${p}|${s.key}`); row[s.key] = a ? measureOf(a, measure) : 0 }
    return row
  })
  return { rows, series, mode }
}
const measureLabelFallback = (m) => (m === 'units' ? 'Units sold' : m === 'profit' ? 'Gross profit' : m === 'margin' ? 'Gross margin' : 'Net sales')

/* --------------------------------------------------------- group comparison */

export function groupComparison(cube, scope) {
  const byOrg = scope.org === 'all'
  const groups = byOrg
    ? ORG_IDS.map((id) => ({ key: id, label: ORGS[id].short, color: ORGS[id].color, scope: { ...scope, org: id } }))
    : cube.categories.filter((c) => c.orgId === scope.org && (scope.category === 'all' || c.id === scope.category)).map((c, i) => ({ key: c.id, label: c.name, color: seriesColor(i), scope: { ...scope, category: c.id } }))
  const rows = groups.map((g) => {
    const k = kpis(cube, g.scope)
    return { ...g, ...k.cur, prev: k.prev, delta: k.prev ? pctDelta(k.cur.revenue, k.prev.revenue) : null, ...k.stock, orgId: byOrg ? g.key : scope.org }
  })
  const total = sum(rows, (r) => r.revenue)
  return { byOrg, rows: rows.map((r) => ({ ...r, share: total ? r.revenue / total : 0 })) }
}

/* ---------------------------------------------------------------- products */

export function productPerformance(cube, scope) {
  const months = selectedMonths(cube, scope.period)
  const pm = priorMonths(cube, scope.period)
  const cur = group(scopedFacts(cube, scope, months), (f) => f.productId)
  const prev = pm ? group(scopedFacts(cube, scope, pm), (f) => f.productId) : null
  const stockBy = new Map(cube.stock.map((s) => [s.id, s]))
  const rows = cube.products.filter((p) => p.active && inScope(p, scope)).map((p) => {
    const s = summarize(cur.get(p.id) ?? [])
    const ps = prev ? summarize(prev.get(p.id) ?? []) : null
    const st = stockBy.get(p.id)
    return { ...p, ...s, unitsDelta: ps ? pctDelta(s.units, ps.units) : null, onHand: st?.onHand ?? 0, status: st?.status ?? 'ok' }
  })
  const total = sum(rows, (r) => r.revenue)
  return rows.map((r) => ({ ...r, share: total ? r.revenue / total : 0 }))
}

/* -------------------------------------------------------------- operations */

export function restockStats(cube, scope) {
  const months = new Set(selectedMonths(cube, scope.period))
  const all = cube.restocks.filter((r) => r.orgId === 'beverage' && (scope.category === 'all' || r.categoryId === scope.category))
  const inPeriod = all.filter((r) => months.has(r.monthKey))
  const closed = inPeriod.filter((r) => r.receivedOn)
  const open = all.filter((r) => r.open)
  const sups = cube.suppliers.filter((s) => s.orgId === 'beverage').map((s) => {
    const mine = inPeriod.filter((r) => r.supplierId === s.id)
    const done = mine.filter((r) => r.receivedOn)
    const openMine = open.filter((r) => r.supplierId === s.id)
    return {
      id: s.id, name: s.name, leadTime: s.leadTime, products: cube.products.filter((p) => p.supplierId === s.id).length,
      orders: mine.length, onTimeRate: done.length ? done.filter((r) => r.onTime).length / done.length : null,
      avgLead: done.length ? sum(done, (r) => r.leadDays) / done.length : null, spend: sum(mine, (r) => r.value),
      open: openMine.length, delayed: openMine.filter((r) => r.delayed).length,
    }
  })
  return {
    orders: inPeriod, open, delayed: open.filter((r) => r.delayed), suppliers: sups,
    onTimeRate: closed.length ? closed.filter((r) => r.onTime).length / closed.length : null,
    avgLead: closed.length ? sum(closed, (r) => r.leadDays) / closed.length : null, spend: sum(inPeriod, (r) => r.value),
    all,
  }
}

export function fulfillmentStats(cube, scope) {
  const months = new Set(selectedMonths(cube, scope.period))
  const all = cube.orders.filter((o) => o.orgId === 'clothing')
  const inPeriod = all.filter((o) => months.has(o.monthKey))
  const shipped = inPeriod.filter((o) => o.shippedOn)
  const live = inPeriod.filter((o) => o.status !== 'Cancelled')
  const whRows = cube.warehouses.filter((w) => w.orgId === 'clothing').map((w) => {
    const mine = inPeriod.filter((o) => o.warehouseId === w.id)
    const sh = mine.filter((o) => o.shippedOn)
    return {
      id: w.id, name: w.name, location: w.location, orders: mine.length, value: sum(mine.filter((o) => o.status !== 'Cancelled'), (o) => o.total),
      onTimeRate: sh.length ? sh.filter((o) => o.onTime).length / sh.length : null, avgShip: sh.length ? sum(sh, (o) => o.shipDays) / sh.length : null,
      open: all.filter((o) => o.warehouseId === w.id && o.open).length, overdue: all.filter((o) => o.warehouseId === w.id && o.overdue).length,
    }
  })
  const statuses = ['Pending', 'Picking', 'Packed', 'Shipped', 'Delivered', 'Cancelled']
  return {
    orders: inPeriod, count: inPeriod.length, value: sum(live, (o) => o.total), warehouses: whRows,
    onTimeRate: shipped.length ? shipped.filter((o) => o.onTime).length / shipped.length : null,
    avgShip: shipped.length ? sum(shipped, (o) => o.shipDays) / shipped.length : null,
    cancelRate: inPeriod.length ? inPeriod.filter((o) => o.status === 'Cancelled').length / inPeriod.length : null,
    open: all.filter((o) => o.open).length, overdue: all.filter((o) => o.overdue).length,
    byStatus: statuses.map((s) => ({ status: s, count: inPeriod.filter((o) => o.status === s).length })),
  }
}

/** Three org-specific headline metrics, pre-formatted for cards. */
export function orgMetrics(cube, orgId, scope) {
  const s = { ...scope, org: orgId }
  if (orgId === 'beverage') {
    const r = restockStats(cube, s)
    return [
      { label: 'Open restock orders', value: int(r.open.length), sub: r.delayed.length ? `${r.delayed.length} delayed` : 'None delayed', tone: r.delayed.length ? 'bad' : 'good' },
      { label: 'Supplier on-time rate', value: pct(r.onTimeRate, 0), sub: `${fmtDays(r.avgLead)} avg lead time`, tone: r.onTimeRate != null && r.onTimeRate < 0.85 ? 'warn' : 'good' },
      { label: 'Restock spend', value: peso(r.spend, true), sub: `${r.orders.length} orders placed` },
    ]
  }
  if (orgId === 'clothing') {
    const f = fulfillmentStats(cube, s)
    return [
      { label: 'Shipped on time', value: pct(f.onTimeRate, 0), sub: `${int(f.count)} orders in period`, tone: f.onTimeRate != null && f.onTimeRate < 0.85 ? 'warn' : 'good' },
      { label: 'Awaiting shipment', value: int(f.open), sub: f.overdue ? `${f.overdue} past ship-by date` : 'None overdue', tone: f.overdue ? 'bad' : 'good' },
      { label: 'Avg days to ship', value: fmtDays(f.avgShip), sub: `${pct(f.cancelRate, 1)} cancelled` },
    ]
  }
  const perf = productPerformance(cube, s)
  const units = sum(perf, (p) => p.units)
  const onHand = sum(perf, (p) => p.onHand)
  const cats = [...group(perf, (p) => p.category)].map(([name, rows]) => ({ name, revenue: sum(rows, (r) => r.revenue) })).sort((a, b) => b.revenue - a.revenue)
  const rev = sum(perf, (p) => p.revenue)
  return [
    { label: 'Sell-through', value: pct(units + onHand ? units / (units + onHand) : null, 0), sub: 'Units sold ÷ (sold + on hand)' },
    { label: 'Avg selling price', value: peso(units ? rev / units : null), sub: `${int(units)} units sold` },
    { label: 'Top category', value: cats[0]?.name ?? '—', sub: cats[0] && rev ? `${pct(cats[0].revenue / rev, 0)} of sales` : '' },
  ]
}

export function attentionItems(cube, scope, limit = 8) {
  const items = []
  const stock = scopedStock(cube, scope)
  stock.filter((s) => s.status === 'out').sort((a, b) => b.monthlyDemand - a.monthlyDemand).forEach((s) =>
    items.push({ id: `o-${s.id}`, orgId: s.orgId, type: 'out', rank: 0, title: `${s.name} is out of stock`, detail: `${s.category} · demand ≈ ${int(s.monthlyDemand)} units/mo`, view: 'catalog' }))
  if (scope.org === 'all' || scope.org === 'beverage')
    cube.restocks.filter((r) => r.delayed && (scope.category === 'all' || r.categoryId === scope.category)).sort((a, b) => b.daysOverdue - a.daysOverdue).forEach((r) =>
      items.push({ id: `r-${r.id}`, orgId: 'beverage', type: 'delayed', rank: 1, title: `${r.supplierName} is ${r.daysOverdue}d late`, detail: `${r.productName} · ${int(r.qty)} units on order`, view: 'restocking' }))
  if (scope.org === 'all' || scope.org === 'clothing')
    cube.orders.filter((o) => o.overdue).sort((a, b) => a.shipBy.localeCompare(b.shipBy)).forEach((o) =>
      items.push({ id: `f-${o.id}`, orgId: 'clothing', type: 'overdue', rank: 2, title: `Order ${o.id} is past its ship-by date`, detail: `${o.warehouse} · ${o.status}`, view: 'fulfillment' }))
  stock.filter((s) => s.status === 'low').sort((a, b) => (a.cover ?? 1e9) - (b.cover ?? 1e9)).forEach((s) =>
    items.push({ id: `l-${s.id}`, orgId: s.orgId, type: 'low', rank: 3, title: `${s.name} is below reorder point`, detail: `${int(s.onHand)} on hand · reorder at ${int(s.reorder)}`, view: 'catalog' }))
  const total = items.length
  // Interleave severity so one org's stock-outs don't crowd everything else out.
  const sorted = items.sort((a, b) => a.rank - b.rank)
  const picked = []
  for (const rank of [0, 1, 2, 3]) picked.push(...sorted.filter((i) => i.rank === rank).slice(0, rank === 0 ? 4 : 2))
  return { items: picked.slice(0, limit), total }
}

/* --------------------------------------------------- pivot & drill-down OLAP */

export function pivot(facts, rowDim, colDim, measure, maxRows = 30) {
  const R = DIMENSIONS[rowDim].get
  const C = DIMENSIONS[colDim].get
  const cells = new Map()
  const rowAgg = new Map()
  const colAgg = new Map()
  const grand = emptyAgg()
  for (const f of facts) {
    const r = R(f), c = C(f)
    const id = `${r}\u0000${c}`
    if (!cells.has(id)) cells.set(id, emptyAgg())
    addTo(cells.get(id), f)
    if (!rowAgg.has(r)) rowAgg.set(r, emptyAgg())
    addTo(rowAgg.get(r), f)
    if (!colAgg.has(c)) colAgg.set(c, emptyAgg())
    addTo(colAgg.get(c), f)
    addTo(grand, f)
  }
  const order = (dim, map) => {
    const keys = [...map.keys()]
    return DIMENSIONS[dim].time ? keys.sort() : keys.sort((a, b) => measureOf(map.get(b), measure) - measureOf(map.get(a), measure))
  }
  const allRows = order(rowDim, rowAgg)
  const cols = order(colDim, colAgg)
  const rows = allRows.slice(0, maxRows).map((r) => ({
    key: r, total: measureOf(rowAgg.get(r), measure),
    cells: cols.map((c) => { const a = cells.get(`${r}\u0000${c}`); return a ? measureOf(a, measure) : null }),
  }))
  let max = 0
  for (const r of rows) for (const v of r.cells) if (v != null && v > max) max = v
  return {
    cols, rows, hiddenRows: Math.max(0, allRows.length - maxRows), max,
    colTotals: cols.map((c) => measureOf(colAgg.get(c), measure)), grand: measureOf(grand, measure),
  }
}

export function drill(facts, levels, path, measure) {
  const level = path.length
  const dim = levels[level]
  const filtered = facts.filter((f) => path.every((v, i) => DIMENSIONS[levels[i]].get(f) === v))
  const buckets = new Map()
  for (const f of filtered) {
    const k = DIMENSIONS[dim].get(f)
    if (!buckets.has(k)) buckets.set(k, emptyAgg())
    addTo(buckets.get(k), f)
  }
  const total = measureOf(withDerived(summarize(filtered)), measure)
  const keys = [...buckets.keys()]
  keys.sort(DIMENSIONS[dim].time ? (a, b) => a.localeCompare(b) : (a, b) => measureOf(buckets.get(b), measure) - measureOf(buckets.get(a), measure))
  return {
    dim, isLeaf: level === levels.length - 1, total,
    nodes: keys.map((k) => { const a = withDerived(buckets.get(k)); return { key: k, ...a, value: measureOf(a, measure), share: measure === 'margin' || !total ? null : measureOf(a, measure) / total } }),
  }
}
