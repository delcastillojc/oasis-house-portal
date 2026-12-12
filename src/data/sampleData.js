// Deterministic sample dataset. Shapes match the Supabase tables in supabase/schema.sql,
// and scripts/generate-seed.mjs turns this same data into supabase/seed.sql.

export const SAMPLE_AS_OF = '2026-12-09'
const FIRST_YEAR = 2025
const MONTHS = 24
const SEED = Number(globalThis.process?.env?.OASIS_SEED || 4242)

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const pad = (n) => String(n).padStart(2, '0')

const SPEC = {
  beverage: {
    prefix: 'BEV', costRatio: 0.38, scale: [350, 2600], reorderK: 0.3,
    season: [0.95, 0.98, 1.12, 1.22, 1.25, 1.05, 0.92, 0.9, 0.95, 1.0, 1.02, 1.1],
    warehouses: [['bev-main', 'Main Commissary', 'Cabuyao, Laguna', 1]],
    departments: {
      'Tea & Coffee': {
        'Milk Tea': [['Classic Milk Tea', 95], ['Wintermelon Milk Tea', 99], ['Okinawa Milk Tea', 110], ['Taro Milk Tea', 105], ['Hokkaido Milk Tea', 115]],
        Coffee: [['Iced Americano', 85], ['Caramel Macchiato', 120], ['Spanish Latte', 125], ['Cold Brew', 110], ['Cappuccino', 105]],
      },
      'Ready-to-drink': {
        Juices: [['Mango Juice', 75], ['Calamansi Juice', 65], ['Pineapple Juice', 70], ['Orange Juice', 80]],
        'Soft Drinks': [['Cola 330ml', 45], ['Lemon-Lime 330ml', 45], ['Root Beer 330ml', 48]],
        Water: [['Still Water 500ml', 25], ['Still Water 1L', 40], ['Sparkling Water 330ml', 55]],
      },
    },
  },
  accessories: {
    prefix: 'ACC', costRatio: 0.46, scale: [18, 150], reorderK: 0.45,
    season: [0.92, 1.05, 0.9, 0.88, 0.9, 0.95, 0.92, 0.95, 1.0, 1.1, 1.28, 1.45],
    warehouses: [['acc-main', 'Store Stockroom', 'Cabuyao, Laguna', 1]],
    departments: {
      Carry: {
        Bags: [['Crossbody Mini Bag', 1450], ['Canvas Tote', 890], ['Everyday Backpack', 1890], ['Belt Bag', 1190]],
        Wallets: [['Slim Card Wallet', 650], ['Zip Long Wallet', 990], ['Coin Pouch', 390]],
      },
      Wearables: {
        Watches: [['Minimalist Quartz Watch', 2490], ['Sport Digital Watch', 1790], ['Leather Strap Watch', 2890]],
        Jewelry: [['Stainless Steel Chain', 790], ['Pearl Drop Earrings', 590], ['Layered Bracelet Set', 690]],
      },
      'Sun & Style': {
        Sunglasses: [['Aviator Sunglasses', 990], ['Retro Round Sunglasses', 890], ['Polarized Wayfarer', 1290]],
        Hats: [['Bucket Hat', 490], ['Baseball Cap', 450]],
      },
    },
  },
  clothing: {
    prefix: 'CLO', costRatio: 0.5, scale: [35, 260], reorderK: 0.4,
    season: [0.9, 0.92, 0.95, 0.98, 1.05, 1.12, 1.0, 1.0, 1.02, 1.08, 1.2, 1.35],
    warehouses: [['clo-main', 'WH Main', 'Cabuyao, Laguna', 0.5], ['clo-east', 'WH East', 'Antipolo, Rizal', 0.28], ['clo-west', 'WH West', 'Bacoor, Cavite', 0.22]],
    departments: {
      Everyday: {
        Tops: [['Essential Crew Tee', 590], ['Linen Button-Up', 1290], ['Ribbed Tank', 450], ['Oversized Polo', 890]],
        Bottoms: [['Straight Fit Jeans', 1690], ['Pleated Chinos', 1390], ['Relaxed Shorts', 790], ['Wide-Leg Trousers', 1490]],
      },
      Occasion: { Dresses: [['Floral Midi Dress', 1890], ['Satin Slip Dress', 2190], ['Wrap Mini Dress', 1590]] },
      Seasonal: { Outerwear: [['Lightweight Bomber', 2490], ['Denim Jacket', 2190], ['Hooded Windbreaker', 1790]] },
      Active: { Activewear: [['Dry-Fit Training Tee', 790], ['Performance Leggings', 1190], ['Running Shorts', 690]] },
    },
  },
}

const SUPPLIERS = [
  ['bev-sup-1', 'Mindoro Tea Traders', 5, 0.93],
  ['bev-sup-2', 'Batangas Coffee Roasters', 4, 0.9],
  ['bev-sup-3', 'Laguna Dairy & Creamer', 3, 0.86],
  ['bev-sup-4', 'Davao Fruit Co.', 6, 0.82],
  ['bev-sup-5', 'Luzon Beverage Distribution', 7, 0.88],
  ['bev-sup-6', 'PureSpring Water Corp.', 4, 0.95],
]
const SUPPLIER_BY_CATEGORY = { 'Milk Tea': ['bev-sup-1', 'bev-sup-3'], Coffee: ['bev-sup-2'], Juices: ['bev-sup-4'], 'Soft Drinks': ['bev-sup-5'], Water: ['bev-sup-6', 'bev-sup-5'] }
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

let cached = null

export function generateSampleRaw() {
  if (cached) return cached
  const rnd = mulberry32(SEED)
  const raw = {
    departments: [], categories: [], warehouses: [], suppliers: [], products: [],
    inventory: [], fact_sales: [], restock_orders: [], fulfillment_orders: [],
  }
  const productMeta = []

  SUPPLIERS.forEach(([id, name, lead]) => raw.suppliers.push({ id, org_id: 'beverage', name, lead_time_days: lead }))

  for (const [orgId, spec] of Object.entries(SPEC)) {
    spec.warehouses.forEach(([id, name, location]) => raw.warehouses.push({ id, org_id: orgId, name, location }))
    let n = 0
    for (const [deptName, cats] of Object.entries(spec.departments)) {
      const deptId = `${spec.prefix.toLowerCase()}-d-${slug(deptName)}`
      raw.departments.push({ id: deptId, org_id: orgId, name: deptName })
      for (const [catName, items] of Object.entries(cats)) {
        const catId = `${spec.prefix.toLowerCase()}-c-${slug(catName)}`
        raw.categories.push({ id: catId, org_id: orgId, department_id: deptId, name: catName })
        items.forEach(([name, price], i) => {
          n += 1
          const id = `${spec.prefix.toLowerCase()}-p-${pad(n)}`
          const costRatio = spec.costRatio + (rnd() - 0.5) * 0.12
          const unitCost = Math.round(price * costRatio * 100) / 100
          const supplierPool = SUPPLIER_BY_CATEGORY[catName]
          const supplier_id = orgId === 'beverage' ? supplierPool[i % supplierPool.length] : null
          raw.products.push({ id, org_id: orgId, category_id: catId, supplier_id, sku: `${spec.prefix}-${pad(n)}${slug(catName).slice(0, 2).toUpperCase()}`, name, unit_price: price, unit_cost: unitCost, is_active: true })
          const base = spec.scale[0] + rnd() ** 2 * spec.scale[1]
          productMeta.push({ id, orgId, price, unitCost, base, growth: 1 + (rnd() - 0.35) * 0.02, season: spec.season, catName })
        })
      }
    }
  }

  // Monthly sales facts (grain: product x month) — shared dimensions make this a "galaxy" of facts.
  const recentUnits = new Map()
  for (const p of productMeta) {
    const series = []
    for (let m = 0; m < MONTHS; m++) {
      const year = FIRST_YEAR + Math.floor(m / 12)
      const month = (m % 12) + 1
      const units = Math.max(1, Math.round(p.base * p.season[month - 1] * p.growth ** m * (0.85 + 0.3 * rnd())))
      series.push(units)
      raw.fact_sales.push({
        org_id: p.orgId, product_id: p.id, date_key: `${year}-${pad(month)}-01`,
        units_sold: units, net_sales: Math.round(units * p.price), cost_of_sales: Math.round(units * p.unitCost),
      })
    }
    recentUnits.set(p.id, (series[MONTHS - 1] + series[MONTHS - 2] + series[MONTHS - 3]) / 3)
  }

  // Inventory snapshot with a realistic mix of healthy, low and stock-out SKUs.
  const stockState = new Map()
  for (const p of productMeta) {
    const spec = SPEC[p.orgId]
    const avg = recentUnits.get(p.id)
    const reorder = Math.max(5, Math.round(avg * spec.reorderK))
    const r = rnd()
    const onHand = r < 0.1 ? 0 : r < 0.28 ? Math.floor(reorder * (0.2 + rnd() * 0.75)) : Math.ceil(reorder * (1.2 + rnd() * 2.3))
    stockState.set(p.id, { onHand, reorder, avg })
    let left = onHand
    spec.warehouses.forEach(([whId, , , share], idx) => {
      const isLast = idx === spec.warehouses.length - 1
      const wh = isLast ? left : Math.floor(onHand * share)
      left -= wh
      raw.inventory.push({ id: `${p.id}@${whId}`, org_id: p.orgId, product_id: p.id, warehouse_id: whId, on_hand: Math.max(0, wh), reorder_point: Math.max(1, Math.round(reorder * share)) })
    })
  }

  // Beverage restocking: closed history + open orders for low / out-of-stock products.
  const bevProducts = productMeta.filter((p) => p.orgId === 'beverage')
  const supplierInfo = Object.fromEntries(SUPPLIERS.map(([id, , lead, rel]) => [id, { lead, rel }]))
  const supplierOf = Object.fromEntries(raw.products.map((p) => [p.id, p.supplier_id]))
  let rid = 0
  const pushRestock = (p, orderedOn, qty, forceOpen) => {
    const sup = supplierOf[p.id]
    const info = supplierInfo[sup]
    const expected = addDays(orderedOn, info.lead)
    let received = null
    let status = 'Pending'
    if (!forceOpen) {
      const late = rnd() > info.rel ? 2 + Math.floor(rnd() * 4) : Math.round((rnd() - 0.6) * 2)
      received = addDays(expected, late)
      status = received <= SAMPLE_AS_OF ? 'Received' : 'In transit'
      if (status === 'In transit') received = null
    } else {
      status = orderedOn <= addDays(SAMPLE_AS_OF, -2) ? 'In transit' : 'Pending'
    }
    rid += 1
    raw.restock_orders.push({ id: `RS-${String(rid).padStart(4, '0')}`, org_id: 'beverage', supplier_id: sup, product_id: p.id, qty, unit_cost: p.unitCost, status, ordered_on: orderedOn, expected_on: expected, received_on: received })
  }
  for (let m = 0; m < MONTHS; m++) {
    const year = FIRST_YEAR + Math.floor(m / 12)
    const month = (m % 12) + 1
    const count = 4 + Math.floor(rnd() * 3)
    for (let k = 0; k < count; k++) {
      const p = bevProducts[Math.floor(rnd() * bevProducts.length)]
      const orderedOn = `${year}-${pad(month)}-${pad(1 + Math.floor(rnd() * 27))}`
      if (orderedOn > addDays(SAMPLE_AS_OF, -26)) continue
      pushRestock(p, orderedOn, Math.round(recentUnits.get(p.id) * (0.6 + rnd() * 0.8)), false)
    }
  }
  bevProducts.forEach((p, i) => {
    const s = stockState.get(p.id)
    const risky = s.onHand <= s.reorder
    if ((risky && rnd() < 0.85) || (!risky && i % 4 === 0)) {
      pushRestock(p, addDays(SAMPLE_AS_OF, -(1 + Math.floor(rnd() * 13))), Math.round(s.avg * (0.8 + rnd() * 0.6)), true)
    }
  })

  // Clothing order fulfillment (no customer records — operational order data only).
  const cloProducts = productMeta.filter((p) => p.orgId === 'clothing')
  const avgPrice = cloProducts.reduce((a, p) => a + p.price, 0) / cloProducts.length
  const whs = SPEC.clothing.warehouses
  const lateRate = { 'clo-main': 0.07, 'clo-east': 0.19, 'clo-west': 0.13 }
  let oid = 0
  const makeOrder = (orderedOn) => {
    const year = Number(orderedOn.slice(0, 4))
    const month = Number(orderedOn.slice(5, 7))
    const pick = rnd()
    const wh = pick < whs[0][3] ? whs[0] : pick < whs[0][3] + whs[1][3] ? whs[1] : whs[2]
    const shipBy = addDays(orderedOn, wh[0] === 'clo-main' ? 2 : 3)
    const lag = rnd() < lateRate[wh[0]] ? (wh[0] === 'clo-main' ? 3 : 4) + Math.floor(rnd() * 3) : 1 + Math.floor(rnd() * (wh[0] === 'clo-main' ? 2 : 3))
    const items = 1 + Math.floor(rnd() * 5)
    let shippedOn = addDays(orderedOn, lag)
    let deliveredOn = addDays(shippedOn, 2 + Math.floor(rnd() * 4))
    let status = 'Delivered'
    if (rnd() < 0.04) { status = 'Cancelled'; shippedOn = null; deliveredOn = null }
    else if (shippedOn > SAMPLE_AS_OF) {
      shippedOn = null; deliveredOn = null
      const age = Math.round((new Date(SAMPLE_AS_OF) - new Date(orderedOn)) / 86400000)
      status = age <= 0 ? 'Pending' : age === 1 ? 'Picking' : 'Packed'
    } else if (deliveredOn > SAMPLE_AS_OF) { deliveredOn = null; status = 'Shipped' }
    oid += 1
    raw.fulfillment_orders.push({ id: `CL-${year % 100}${pad(month)}-${String(oid).padStart(4, '0')}`, org_id: 'clothing', warehouse_id: wh[0], channel: ['Online', 'Retail', 'Wholesale'][Math.floor(rnd() * rnd() * 3)], items, order_total: Math.round(items * avgPrice * (0.75 + rnd() * 0.5)), status, ordered_on: orderedOn, ship_by: shipBy, shipped_on: shippedOn, delivered_on: deliveredOn })
  }
  for (let m = 0; m < MONTHS; m++) {
    const year = FIRST_YEAR + Math.floor(m / 12)
    const month = (m % 12) + 1
    const count = Math.round((14 + Math.floor(rnd() * 9)) * SPEC.clothing.season[month - 1])
    for (let k = 0; k < count; k++) {
      const orderedOn = `${year}-${pad(month)}-${pad(1 + Math.floor(rnd() * 28))}`
      if (orderedOn <= addDays(SAMPLE_AS_OF, -8)) makeOrder(orderedOn)
    }
  }
  // Recent orders still moving through the warehouse pipeline.
  for (let d = -7; d <= 0; d++) for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) makeOrder(addDays(SAMPLE_AS_OF, d))

  cached = raw
  return raw
}
