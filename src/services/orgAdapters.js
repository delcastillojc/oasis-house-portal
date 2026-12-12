import { orgDatabase } from '../lib/supabase'

/**
 * Tables this portal is allowed to read. It is a strict allow-list: customer,
 * client, user and account tables are never requested, so no customer record
 * can reach the Super Admin views. Every organization database is read with
 * the same list.
 */
export const TABLES = [
  'departments', 'categories', 'warehouses', 'suppliers', 'products',
  'inventory', 'fact_sales', 'restock_orders', 'fulfillment_orders',
]

// A second guard in case the list ever grows.
const PRIVATE_TABLE = /customer|client|user|member|account|contact|email/i
const readable = (table) => TABLES.includes(table) && !PRIVATE_TABLE.test(table)

// Some organization projects name their sales table differently. Try these in order.
const SALES_CANDIDATES = ['fact_sales', 'sales', 'order_lines', 'line_items']

const num = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
const text = (value, fallback = '') => (value == null || value === '' ? fallback : String(value))
const dateKey = (value) => {
  if (!value) return null
  const raw = String(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null
}
const idOf = (row, ...keys) => {
  for (const key of keys) if (row[key] != null && row[key] !== '') return String(row[key])
  return null
}

async function readPages(client, table, columns = '*') {
  const pageSize = 1000
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client.from(table).select(columns).range(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) break
  }
  return rows
}

async function fetchTable(client, table) {
  if (!readable(table)) return []
  return readPages(client, table)
}

async function fetchAllTables(client, orgId) {
  const names = [...TABLES]
  const settled = await Promise.allSettled(names.map((table) => fetchTable(client, table)))
  const tables = Object.fromEntries(names.map((table) => [table, []]))
  const errors = {}
  settled.forEach((result, i) => {
    const table = names[i]
    if (result.status === 'fulfilled') tables[table] = result.value
    else errors[table] = result.reason?.message ?? String(result.reason)
  })

  // Sales may sit in a differently named table in an organization project.
  if (!tables.fact_sales.length) {
    for (const candidate of SALES_CANDIDATES) {
      if (candidate === 'fact_sales' || tables[candidate]) continue
      try {
        const rows = await fetchTable(client, candidate)
        if (rows.length) {
          tables.fact_sales = rows
          break
        }
      } catch {
        // Optional table — ignore and keep looking.
      }
    }
  }

  // Organization projects usually scope a table by org_id, but records without
  // one still belong to this organization, so stamp it on.
  for (const table of names) {
    tables[table] = tables[table].map((row) => ({ ...row, org_id: row.org_id ?? orgId }))
  }
  return { tables, errors }
}

/** Coerce one organization's raw tables into the shapes the analytics cube expects. */
function normalizeOrgTables(orgId, rawTables) {
  const pick = (table) => (Array.isArray(rawTables?.[table]) ? rawTables[table] : [])
  const scoped = (table) => pick(table).filter((row) => row.org_id === orgId || row.org_id == null)

  const departments = scoped('departments')
    .map((row) => ({ id: idOf(row, 'id', 'department_id'), org_id: orgId, name: text(row.name, 'Unnamed department') }))
    .filter((row) => row.id)

  const categories = scoped('categories')
    .map((row) => ({
      id: idOf(row, 'id', 'category_id'), org_id: orgId,
      department_id: row.department_id == null ? null : String(row.department_id),
      name: text(row.name, 'Uncategorized'),
    }))
    .filter((row) => row.id)

  const warehouses = scoped('warehouses')
    .map((row) => ({
      id: idOf(row, 'id', 'warehouse_id'), org_id: orgId,
      name: text(row.name, 'Main warehouse'), location: text(row.location ?? row.address, '—'),
    }))
    .filter((row) => row.id)

  const suppliers = scoped('suppliers')
    .map((row) => ({
      id: idOf(row, 'id', 'supplier_id'), org_id: orgId, name: text(row.name, 'Unnamed supplier'),
      lead_time_days: num(row.lead_time_days ?? row.lead_time ?? row.lead_days),
    }))
    .filter((row) => row.id)

  const products = scoped('products')
    .map((row) => {
      const id = idOf(row, 'id', 'product_id')
      const price = num(row.unit_price ?? row.price ?? row.selling_price)
      const cost = num(row.unit_cost ?? row.cost ?? row.cost_price)
      return {
        id, org_id: orgId, sku: text(row.sku, id ?? '—'), name: text(row.name, 'Unnamed product'),
        category_id: row.category_id == null ? null : String(row.category_id),
        supplier_id: row.supplier_id == null ? null : String(row.supplier_id),
        unit_price: price, unit_cost: cost || Math.round(price * 0.5 * 100) / 100,
        is_active: row.is_active !== false,
      }
    })
    .filter((row) => row.id)
  const productsById = new Map(products.map((p) => [p.id, p]))

  const inventory = scoped('inventory')
    .map((row) => ({
      id: idOf(row, 'id', 'inventory_id') ?? `${row.product_id}:${row.warehouse_id}`,
      org_id: orgId,
      product_id: row.product_id == null ? null : String(row.product_id),
      warehouse_id: row.warehouse_id == null ? null : String(row.warehouse_id),
      on_hand: num(row.on_hand ?? row.quantity ?? row.stock ?? row.qty),
      reorder_point: num(row.reorder_point ?? row.reorder_level ?? row.reorder),
    }))
    .filter((row) => row.product_id && productsById.has(row.product_id))

  const fact_sales = scoped('fact_sales')
    .map((row) => {
      const productId = idOf(row, 'product_id', 'item_id', 'sku_id')
      const product = productsById.get(productId)
      if (!product) return null
      const on = dateKey(row.date_key ?? row.sale_date ?? row.sold_on ?? row.date ?? row.created_at)
      if (!on) return null
      const units = num(row.units_sold ?? row.quantity ?? row.qty ?? row.units)
      const revenue = num(row.net_sales ?? row.revenue ?? row.total ?? row.amount) || units * product.unit_price
      const cost = num(row.cost_of_sales ?? row.cost ?? row.total_cost) || units * product.unit_cost
      return {
        id: idOf(row, 'id', 'sale_id') ?? `${productId}:${on}`,
        org_id: orgId, product_id: productId, date_key: on,
        units_sold: units, net_sales: revenue, cost_of_sales: cost,
      }
    })
    .filter(Boolean)

  const restock_orders = scoped('restock_orders')
    .map((row) => {
      const orderedOn = dateKey(row.ordered_on ?? row.ordered_at ?? row.created_at ?? row.date)
      if (!orderedOn) return null
      return {
        id: idOf(row, 'id', 'order_id') ?? `RS-${orderedOn}`, org_id: orgId,
        supplier_id: row.supplier_id == null ? null : String(row.supplier_id),
        product_id: row.product_id == null ? null : String(row.product_id),
        qty: num(row.qty ?? row.quantity), unit_cost: num(row.unit_cost ?? row.cost),
        status: text(row.status, 'Pending'),
        ordered_on: orderedOn,
        expected_on: dateKey(row.expected_on ?? row.expected_date) ?? orderedOn,
        received_on: dateKey(row.received_on ?? row.received_at),
      }
    })
    .filter(Boolean)

  const fulfillment_orders = scoped('fulfillment_orders')
    .map((row) => {
      const orderedOn = dateKey(row.ordered_on ?? row.ordered_at ?? row.created_at ?? row.date)
      if (!orderedOn) return null
      return {
        id: idOf(row, 'id', 'order_id') ?? `FO-${orderedOn}`, org_id: orgId,
        warehouse_id: row.warehouse_id == null ? null : String(row.warehouse_id),
        channel: row.channel ?? row.sales_channel ?? '—',
        items: num(row.items ?? row.item_count ?? row.lines),
        order_total: num(row.order_total ?? row.total ?? row.amount),
        status: text(row.status, 'Pending'),
        ordered_on: orderedOn,
        ship_by: dateKey(row.ship_by ?? row.ship_by_date) ?? orderedOn,
        shipped_on: dateKey(row.shipped_on ?? row.shipped_at),
        delivered_on: dateKey(row.delivered_on ?? row.delivered_at),
      }
    })
    .filter(Boolean)

  return {
    departments, categories, warehouses, suppliers, products,
    inventory, fact_sales, restock_orders, fulfillment_orders,
  }
}

/* ------------------------------------------------- Clothing organization DB */

/**
 * The Oasis Clothing project has its own schema: `products`, `orders`,
 * `order_items` (or `order_item`) and optionally `inventory_movements`.
 * Customer and account columns are never requested from `orders` — only the
 * operational columns below may be read. The same pattern also strips such
 * keys from every row before it is stored.
 */
const PII_COLUMN = /^(user|user_id|users|profile|profile_id|profiles|customer|customer_id|customer_name|customer_email|customer_phone|phone|phone_number|mobile|address|street|barangay|city|province|zip|postal_code|shipping_address|billing_address|email|full_name)$/i

const ORDER_COLUMNS = [
  'id', 'order_number', 'status', 'order_status', 'shipment_status', 'shipping_status',
  'total', 'total_amount', 'grand_total', 'subtotal', 'amount', 'order_total', 'item_count',
  'channel', 'source', 'order_date', 'ordered_at', 'placed_at', 'created_at',
  'ship_by', 'ship_by_date', 'shipped_at', 'shipped_on', 'delivered_at', 'delivered_on',
]

const firstNum = (row, keys) => {
  for (const key of keys) if (row[key] != null && row[key] !== '') return num(row[key])
  return null
}

const slugId = (value) => text(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'other'

const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Order/shipment status → the six statuses the fulfillment view uses. */
const ORDER_STATUS = [
  [/cancel|refund|void|failed/, 'Cancelled'],
  [/deliver|complete|fulfil|closed/, 'Delivered'],
  [/ship|transit|dispatch|out.?for.?delivery|handed/, 'Shipped'],
  [/pack|ready|label/, 'Packed'],
  [/pick|process|confirm|prepar|paid|approv|sourc/, 'Picking'],
  [/pending|unpaid|await|new|draft|open/, 'Pending'],
]
const clothingStatus = (value) => {
  const raw = text(value).trim()
  if (!raw) return ''
  const key = raw.toLowerCase().replace(/[_-]+/g, ' ')
  for (const [pattern, label] of ORDER_STATUS) if (pattern.test(key)) return label
  return raw.length <= 20 ? raw.charAt(0).toUpperCase() + raw.slice(1) : ''
}

// Order and shipment status can disagree. Keep the further stage of the two.
const CLOTHING_STAGES = ['Pending', 'Picking', 'Packed', 'Shipped', 'Delivered']
const clothingOrderStatus = (...values) => {
  const found = values.map(clothingStatus).filter(Boolean)
  if (found.includes('Cancelled')) return 'Cancelled'
  const ranked = found.filter((status) => CLOTHING_STAGES.includes(status))
  if (!ranked.length) return found[0] ?? 'Pending'
  return ranked.sort((a, b) => CLOTHING_STAGES.indexOf(b) - CLOTHING_STAGES.indexOf(a))[0]
}

/**
 * Reads only the safe columns of a table. If the project does not have one of
 * them, the column is dropped and the read is tried again, so an unknown schema
 * never forces a `select('*')` that would pull customer fields.
 */
async function fetchSafeTable(client, table, wanted) {
  const columns = wanted.filter((column) => !PII_COLUMN.test(column))
  for (let attempt = 0; columns.length && attempt <= wanted.length; attempt += 1) {
    const { error } = await client.from(table).select(columns.join(',')).limit(1)
    if (!error) return readPages(client, table, columns.join(','))
    const missing = /column\s+(?:"?\w+"?\.)?"?(\w+)"?\s+does not exist/i.exec(error.message ?? '')
    const name = missing?.[1]
    const at = name ? columns.findIndex((column) => column.toLowerCase() === name.toLowerCase()) : -1
    if (at === -1) throw error
    columns.splice(at, 1)
  }
  throw new Error(`No readable operational columns in ${table}`)
}

async function fetchClothingTables(client, orgId) {
  const errors = {}
  const tables = Object.fromEntries(TABLES.map((table) => [table, []]))
  const read = async (table, columns) => {
    try {
      if (columns === '*') return await readPages(client, table, '*')
      return columns ? await fetchSafeTable(client, table, columns) : await readPages(client, table)
    } catch (err) {
      errors[table] = err?.message ?? String(err)
      return []
    }
  }

  // The Clothing project only guarantees `products`, `orders` and `order_items`.
  // `departments`, `categories`, `warehouses` and `inventory` are not queried at
  // all: the normaliser derives them from `products`. An absent table therefore
  // never shows up as a read error.
  // `products` holds no customer fields, so read every column. A `select('*')`
  // cannot fail on a column name that this project does not have.
  const [products, movements, orders] = await Promise.all([
    read('products', '*'), read('inventory_movements'), read('orders', ORDER_COLUMNS),
  ])
  let orderItems = await read('order_items')
  if (!orderItems.length) {
    delete errors.order_items
    orderItems = await read('order_item')
    if (errors.order_item) delete errors.order_item
  }

  const clean = (rows) => rows.map((row) => {
    const kept = {}
    for (const [key, value] of Object.entries(row)) if (!PII_COLUMN.test(key)) kept[key] = value
    kept.org_id = kept.org_id ?? orgId
    return kept
  })

  tables.products = clean(products)
  tables.orders = clean(orders)
  tables.order_items = clean(orderItems)
  tables.inventory_movements = clean(movements)
  return { tables, errors }
}

/* ------------------------------------ Beverage / Accessories organization DB */

// A Supabase project says this when a table is absent from the schema cache.
const MISSING_TABLE = /PGRST205|could not find the table|does not exist in the schema cache/i

// Operational tables a project may simply not have. An absent table is not a
// read failure, so it must not show a red banner.
const OPTIONAL_TABLES = new Set([
  'departments', 'categories', 'warehouses', 'suppliers', 'inventory', 'inventory_movements',
  'orders', 'order_items', 'order_item', 'sales', 'sale_items',
  'fact_sales', 'restock_orders', 'fulfillment_orders',
])

/** Drops "table not in schema cache" errors when `products` did read, so a
 * missing optional table never looks like a broken connection. */
function filterOptionalErrors(errors, tables) {
  const hasProducts = (tables?.products?.length ?? 0) > 0
  const kept = {}
  for (const [table, message] of Object.entries(errors ?? {})) {
    if (table !== 'products' && hasProducts && OPTIONAL_TABLES.has(table) && MISSING_TABLE.test(String(message))) continue
    kept[table] = message
  }
  return kept
}

/* Explicit, PII-free column lists. Customer and account columns are never asked
 * for, so `select('*')` is only used for `products`. */
const ITEM_COLUMNS = [
  'id', 'order_id', 'sale_id', 'product_id', 'sku', 'product_sku', 'product_code',
  'quantity', 'qty', 'units', 'count', 'quantity_ordered',
  'unit_price', 'price', 'unit_cost', 'total', 'line_total', 'total_price',
  'subtotal', 'amount', 'line_amount', 'price_total', 'created_at',
]

const SALE_COLUMNS = [
  'id', 'sale_id', 'order_id', 'invoice_number', 'product_id', 'sku', 'status',
  'quantity', 'qty', 'units', 'units_sold', 'unit_price', 'price',
  'total', 'total_amount', 'subtotal', 'amount', 'net_sales', 'revenue',
  'cost', 'cost_of_sales', 'total_cost', 'channel', 'source',
  'sale_date', 'sold_on', 'date', 'date_key', 'created_at',
]

const SUPPLIER_COLUMNS = [
  'id', 'supplier_id', 'name', 'company', 'company_name', 'supplier_name',
  'lead_time_days', 'lead_time', 'lead_days', 'is_active', 'created_at',
]

const INVENTORY_COLUMNS = [
  'id', 'inventory_id', 'product_id', 'warehouse_id',
  'on_hand', 'quantity', 'stock', 'qty', 'stock_qty', 'available_stock',
  'reorder_point', 'reorder_level', 'low_stock_threshold', 'minimum_stock',
]

const MOVEMENT_COLUMNS = [
  'id', 'movement_id', 'product_id', 'sku', 'warehouse_id',
  'movement_type', 'type', 'reason', 'kind',
  'quantity_change', 'change', 'delta', 'quantity', 'qty', 'units', 'amount',
  'created_at', 'moved_at', 'movement_date', 'date', 'occurred_at',
]

/**
 * Reads the operational tables of a Beverage or Accessories project:
 * `products` (every column), `orders` + `order_items`/`order_item` or
 * `sales` + `sale_items`, and `suppliers`, `inventory` and
 * `inventory_movements` when the project has them.
 */
async function fetchStoreTables(client, orgId) {
  const errors = {}
  const tables = Object.fromEntries(TABLES.map((table) => [table, []]))
  const read = async (table, columns) => {
    try {
      if (columns === '*') return await readPages(client, table, '*')
      return columns ? await fetchSafeTable(client, table, columns) : await readPages(client, table)
    } catch (err) {
      errors[table] = err?.message ?? String(err)
      return []
    }
  }

  const [products, suppliers, inventory, movements, orders] = await Promise.all([
    read('products', '*'),
    read('suppliers', SUPPLIER_COLUMNS),
    read('inventory', INVENTORY_COLUMNS),
    read('inventory_movements', MOVEMENT_COLUMNS),
    read('orders', ORDER_COLUMNS),
  ])

  let orderItems = await read('order_items', ITEM_COLUMNS)
  if (!orderItems.length) {
    delete errors.order_items
    orderItems = await read('order_item', ITEM_COLUMNS)
    if (errors.order_item) delete errors.order_item
  }

  // Sales may live in a flat `sales` table with `sale_items` lines.
  const sales = await read('sales', SALE_COLUMNS)
  const saleItems = sales.length ? await read('sale_items', ITEM_COLUMNS) : []

  const clean = (rows) => rows.map((row) => {
    const kept = {}
    for (const [key, value] of Object.entries(row)) if (!PII_COLUMN.test(key)) kept[key] = value
    kept.org_id = kept.org_id ?? orgId
    return kept
  })

  tables.products = clean(products)
  tables.suppliers = clean(suppliers)
  tables.inventory = clean(inventory)
  tables.inventory_movements = clean(movements)
  tables.orders = clean(orders)
  tables.order_items = clean(orderItems)
  tables.sales = clean(sales)
  tables.sale_items = clean(saleItems)
  return { tables, errors }
}

/**
 * Maps an operational schema into the unified Super Admin tables. Categories
 * and the warehouse come from `products` when the project has no dimension
 * tables. Sales come from `orders` + `order_items`, or from `sales` +
 * `sale_items`; fulfillment comes from `orders`.
 */
function normalizeOperationalTables(orgId, label, rawTables) {
  const pick = (table) => (Array.isArray(rawTables?.[table]) ? rawTables[table] : [])

  const deptId = `${orgId}-dept`
  const departments = [{ id: deptId, org_id: orgId, name: label }]

  const categories = []
  const categoryByName = new Map()
  const categoryIds = new Set()
  const addCategory = (value) => {
    const name = text(value).trim() || label
    const key = name.toLowerCase()
    if (categoryByName.has(key)) return categoryByName.get(key)
    const id = `${orgId}-cat-${slugId(name)}`
    categories.push({ id, org_id: orgId, department_id: deptId, name })
    categoryByName.set(key, id)
    categoryIds.add(id)
    return id
  }
  for (const row of pick('categories')) {
    const id = idOf(row, 'id', 'category_id')
    const name = text(row.name ?? row.category ?? row.title).trim()
    if (!id || !name || categoryByName.has(name.toLowerCase())) continue
    categories.push({ id, org_id: orgId, department_id: deptId, name })
    categoryByName.set(name.toLowerCase(), id)
    categoryIds.add(id)
  }

  const warehouses = []
  const warehouseByName = new Map()
  const warehouseIds = new Set()
  const addWarehouse = (value, location) => {
    const name = text(value).trim()
    if (!name) return null
    const key = name.toLowerCase()
    if (warehouseByName.has(key)) return warehouseByName.get(key)
    const id = `${orgId}-wh-${slugId(name)}`
    warehouses.push({ id, org_id: orgId, name, location: text(location, '—') })
    warehouseByName.set(key, id)
    warehouseIds.add(id)
    return id
  }
  for (const row of pick('warehouses')) {
    const id = idOf(row, 'id', 'warehouse_id')
    const name = text(row.name ?? row.warehouse).trim()
    if (!id || !name) continue
    warehouses.push({ id, org_id: orgId, name, location: text(row.location ?? row.address, '—') })
    warehouseByName.set(name.toLowerCase(), id)
    warehouseIds.add(id)
  }

  const products = []
  const stockOf = new Map()
  const reorderOf = new Map()
  const warehouseOf = new Map()

  const suppliers = pick('suppliers')
    .map((row) => ({
      id: idOf(row, 'id', 'supplier_id'),
      org_id: orgId,
      name: text(row.name ?? row.company ?? row.company_name ?? row.supplier_name, 'Unnamed supplier'),
      lead_time_days: firstNum(row, ['lead_time_days', 'lead_time', 'lead_days']) ?? 0,
    }))
    .filter((row) => row.id)
  const supplierIds = new Set(suppliers.map((row) => row.id))

  for (const row of pick('products')) {
    const id = idOf(row, 'id', 'product_id')
    if (!id) continue
    const price = firstNum(row, ['price', 'unit_price', 'selling_price', 'retail_price', 'srp', 'amount']) ?? 0
    const cost = firstNum(row, ['cost', 'unit_cost', 'cost_price', 'purchase_price', 'capital']) ?? 0
    const categoryText = text(
      row.category ?? row.category_name ?? row.type ?? row.product_type ?? row.product_category ?? row.collection ?? row.department,
    )
    const categoryId = row.category_id != null && categoryIds.has(String(row.category_id))
      ? String(row.category_id)
      : addCategory(categoryText)
    const warehouseText = text(row.warehouse ?? row.warehouse_name ?? row.location ?? row.store)
    const warehouseId = row.warehouse_id != null && warehouseIds.has(String(row.warehouse_id))
      ? String(row.warehouse_id)
      : warehouseText ? addWarehouse(warehouseText) : null

    products.push({
      id, org_id: orgId,
      sku: text(row.sku ?? row.code ?? row.product_code ?? row.slug, id),
      name: text(row.name ?? row.product_name ?? row.title, 'Unnamed product'),
      category_id: categoryId,
      supplier_id: row.supplier_id != null && supplierIds.has(String(row.supplier_id))
        ? String(row.supplier_id)
        : null,
      unit_price: price,
      unit_cost: cost || Math.round(price * 0.5 * 100) / 100,
      is_active: row.is_active !== false && row.active !== false
        && !/inactive|archived|disabled|draft/.test(text(row.status).toLowerCase()),
    })
    stockOf.set(id, firstNum(row, [
      'stock', 'stock_qty', 'stock_quantity', 'quantity', 'qty', 'on_hand', 'current_stock',
      'inventory_quantity', 'available_stock', 'quantity_on_hand', 'stocks',
    ]))
    reorderOf.set(id, firstNum(row, [
      'reorder_level', 'reorder_point', 'low_stock_threshold', 'minimum_stock', 'min_stock',
      'reorder_threshold', 'restock_level',
    ]))
    if (warehouseId) warehouseOf.set(id, warehouseId)
  }

  if (!warehouses.length) {
    warehouses.push({ id: `${orgId}-wh-main`, org_id: orgId, name: `${label} warehouse`, location: '—' })
    warehouseIds.add(`${orgId}-wh-main`)
  }
  const defaultWarehouse = warehouses[0].id

  const productsById = new Map(products.map((product) => [product.id, product]))
  const productBySku = new Map(products.map((product) => [product.sku.toLowerCase(), product.id]))

  const itemProduct = (row) => {
    const direct = idOf(row, 'product_id', 'productId', 'item_product_id')
    if (direct && productsById.has(direct)) return productsById.get(direct)
    const sku = text(row.sku ?? row.product_sku ?? row.product_code).toLowerCase()
    const id = sku ? productBySku.get(sku) : null
    return id ? productsById.get(id) : null
  }
  const itemQty = (row) => firstNum(row, ['quantity', 'qty', 'units', 'count', 'quantity_ordered']) ?? 0
  const itemTotal = (row, product) => {
    const total = firstNum(row, ['line_total', 'total_price', 'total', 'subtotal', 'amount', 'line_amount', 'price_total'])
    if (total != null) return total
    const each = firstNum(row, ['unit_price', 'price', 'unit_cost']) ?? product.unit_price
    return itemQty(row) * each
  }

  const itemsByOrder = new Map()
  for (const row of pick('order_items')) {
    const orderId = idOf(row, 'order_id', 'orderId', 'order')
    if (!orderId) continue
    if (!itemsByOrder.has(orderId)) itemsByOrder.set(orderId, [])
    itemsByOrder.get(orderId).push(row)
  }

  const fact_sales = []
  const fulfillment_orders = []

  for (const row of pick('orders')) {
    const id = idOf(row, 'id', 'order_id', 'order_number', 'number')
    const orderedOn = dateKey(
      row.order_date ?? row.ordered_at ?? row.placed_at ?? row.created_at ?? row.date ?? row.order_created_at,
    )
    if (!id || !orderedOn) continue
    const lines = itemsByOrder.get(id) ?? []
    const shippedOn = dateKey(
      row.shipped_at ?? row.shipped_on ?? row.shipped_date ?? row.dispatched_at ?? row.dispatch_date,
    )
    const deliveredOn = dateKey(row.delivered_at ?? row.delivered_on ?? row.delivered_date ?? row.delivery_date)
    let status = clothingOrderStatus(
      row.order_status ?? row.status,
      row.shipment_status ?? row.shipping_status,
    )
    if (deliveredOn) status = 'Delivered'
    else if (shippedOn && (status === 'Pending' || status === 'Picking' || status === 'Packed')) status = 'Shipped'

    if (status !== 'Cancelled') {
      lines.forEach((line, index) => {
        const product = itemProduct(line)
        const qty = itemQty(line)
        if (!product || qty <= 0) return
        fact_sales.push({
          id: `${id}:${product.id}:${index}`,
          org_id: orgId, product_id: product.id, date_key: orderedOn,
          units_sold: qty,
          net_sales: itemTotal(line, product),
          cost_of_sales: Math.round(qty * product.unit_cost * 100) / 100,
        })
      })
    }

    const lineUnits = lines.reduce((total, line) => total + itemQty(line), 0)
    const lineValue = lines.reduce((total, line) => {
      const product = itemProduct(line)
      return total + (product ? itemTotal(line, product) : 0)
    }, 0)
    const firstProduct = lines.map(itemProduct).find(Boolean)

    fulfillment_orders.push({
      id, org_id: orgId,
      warehouse_id: (firstProduct && warehouseOf.get(firstProduct.id)) || defaultWarehouse,
      channel: text(row.channel ?? row.sales_channel ?? row.source, 'Online'),
      items: lineUnits || firstNum(row, ['item_count', 'items', 'total_items', 'line_count']) || lines.length,
      order_total: firstNum(row, ['total', 'total_amount', 'grand_total', 'order_total', 'subtotal', 'amount']) ?? lineValue,
      status, ordered_on: orderedOn,
      ship_by: dateKey(row.ship_by ?? row.ship_by_date ?? row.ship_deadline) ?? addDays(orderedOn, 3),
      shipped_on: shippedOn,
      delivered_on: deliveredOn,
    })
  }

  // Some projects have no `orders` table: sales then come from flat `sales`
  // rows, with `sale_items` as optional lines.
  if (!fact_sales.length) {
    const itemsBySale = new Map()
    for (const row of pick('sale_items')) {
      const saleId = idOf(row, 'sale_id', 'order_id', 'invoice_number')
      if (!saleId) continue
      if (!itemsBySale.has(saleId)) itemsBySale.set(saleId, [])
      itemsBySale.get(saleId).push(row)
    }
    for (const [index, row] of pick('sales').entries()) {
      const on = dateKey(row.sale_date ?? row.sold_on ?? row.date ?? row.date_key ?? row.created_at)
      if (!on || clothingStatus(row.status) === 'Cancelled') continue
      const saleId = idOf(row, 'id', 'sale_id', 'invoice_number')
      const lines = (saleId && itemsBySale.get(saleId)) || []
      if (lines.length) {
        lines.forEach((line, at) => {
          const product = itemProduct(line)
          const qty = itemQty(line)
          if (!product || qty <= 0) return
          fact_sales.push({
            id: `${saleId}:${product.id}:${at}`, org_id: orgId, product_id: product.id, date_key: on,
            units_sold: qty, net_sales: itemTotal(line, product),
            cost_of_sales: Math.round(qty * product.unit_cost * 100) / 100,
          })
        })
        continue
      }
      const product = itemProduct(row)
      const qty = itemQty(row)
      if (!product || qty <= 0) continue
      fact_sales.push({
        id: idOf(row, 'id', 'sale_id') ?? `${product.id}:${on}:${index}`,
        org_id: orgId, product_id: product.id, date_key: on,
        units_sold: qty, net_sales: itemTotal(row, product),
        cost_of_sales: Math.round(qty * product.unit_cost * 100) / 100,
      })
    }
  }

  // Stock movement is optional context. Only inbound movements become restock rows.
  const restock_orders = []
  for (const [index, row] of pick('inventory_movements').entries()) {
    const on = dateKey(row.created_at ?? row.moved_at ?? row.movement_date ?? row.date ?? row.occurred_at)
    if (!on) continue
    const kind = text(row.movement_type ?? row.type ?? row.reason ?? row.kind).toLowerCase()
    if (/^(out|outbound|sale|sold|damage|shrink|loss|transfer.?out|adjust.?out)/.test(kind)) continue
    const delta = firstNum(row, ['quantity_change', 'change', 'delta', 'quantity', 'qty', 'units', 'amount'])
    const inbound = (delta ?? 0) > 0
      || /^(in|inbound|receive|received|restock|return|delivery|purchase|stock.?in|adjust.?in)/.test(kind)
    if (!inbound) continue
    const product = itemProduct(row)
    const qty = Math.abs(delta ?? 0)
    if (!product || qty <= 0) continue
    restock_orders.push({
      id: idOf(row, 'id', 'movement_id') ?? `${orgId}-mv-${index}`,
      org_id: orgId, supplier_id: null, product_id: product.id,
      qty, unit_cost: product.unit_cost, status: 'Received',
      ordered_on: on, expected_on: on, received_on: on,
    })
  }

  const inventory = []
  const covered = new Set()
  for (const row of pick('inventory')) {
    const productId = idOf(row, 'product_id', 'productId')
    if (!productId || !productsById.has(productId)) continue
    const warehouseId = row.warehouse_id != null && warehouseIds.has(String(row.warehouse_id))
      ? String(row.warehouse_id)
      : warehouseOf.get(productId) ?? defaultWarehouse
    inventory.push({
      id: idOf(row, 'id', 'inventory_id') ?? `${productId}:${warehouseId}`,
      org_id: orgId, product_id: productId, warehouse_id: warehouseId,
      on_hand: firstNum(row, ['on_hand', 'quantity', 'stock', 'qty', 'stock_qty', 'available_stock']) ?? 0,
      reorder_point: firstNum(row, ['reorder_point', 'reorder_level', 'low_stock_threshold', 'minimum_stock']) ?? 0,
    })
    covered.add(productId)
  }
  for (const product of products) {
    if (covered.has(product.id)) continue
    const warehouseId = warehouseOf.get(product.id) ?? defaultWarehouse
    inventory.push({
      id: `${product.id}:${warehouseId}`,
      org_id: orgId, product_id: product.id, warehouse_id: warehouseId,
      on_hand: stockOf.get(product.id) ?? 0,
      reorder_point: reorderOf.get(product.id) ?? 0,
    })
  }

  return {
    departments, categories, warehouses, suppliers, products,
    inventory, fact_sales, restock_orders, fulfillment_orders,
  }
}

const countTables = (tables) => Object.fromEntries(TABLES.map((t) => [t, tables[t]?.length ?? 0]))
const tablesForOrg = (tables, orgId) => Object.fromEntries(
  TABLES.map((table) => [table, (tables?.[table] ?? []).filter((row) => row.org_id === orgId)]),
)

function createAdapter(orgId, label, meta, strategy = {}) {
  const readTables = strategy.fetch ?? fetchAllTables
  const normalize = strategy.normalize ?? ((id, tables) => normalizeOrgTables(id, tables))
  return {
    id: orgId,
    label,
    appUrl: meta?.appUrl ?? null,
    configured: Boolean(meta?.configured),
    host: meta?.host ?? null,
    /**
     * Order: this organization's own Supabase project → the central Super Admin
     * database (filtered to this org) → the built-in sample data.
     * Never throws; a broken organization connection only changes its source.
     */
    async load({ central, sample } = {}) {
      const db = orgDatabase[orgId]
      if (db?.client) {
        try {
          const { tables, errors } = await readTables(db.client, orgId)
          const normalized = normalize(orgId, tables)
          const cleanErrors = filterOptionalErrors(errors, tables)
          if (normalized.products.length) {
            return {
              source: 'supabase', live: true, tables: normalized,
              host: db.host, configured: true, appUrl: db.appUrl,
              reason: `Live data from the ${label} Supabase project`,
              errors: cleanErrors, counts: countTables(normalized),
            }
          }
          const fallback = fallbackFrom(orgId, { central, sample })
          const productError = cleanErrors?.products
          const rows = tables.products?.length ?? 0
          const problem = productError
            ? `could not read products from the ${label} project: ${productError}`
            : rows
              ? `the ${label} products table returned ${rows} row(s) but none could be mapped — check that each row has an id`
              : `the ${label} project is connected but has no products yet`
          return {
            ...fallback,
            configured: true, host: db.host, appUrl: db.appUrl, errors: cleanErrors,
            reason: `${fallback.reason} (${problem})`,
          }
        } catch (err) {
          const fallback = fallbackFrom(orgId, { central, sample })
          return {
            ...fallback, configured: true, host: db.host, appUrl: db.appUrl,
            reason: `${fallback.reason} (could not read the ${label} project: ${err?.message ?? err})`,
          }
        }
      }
      const fallback = fallbackFrom(orgId, { central, sample })
      return { ...fallback, configured: false, host: null, appUrl: db?.appUrl ?? null }
    },
  }
}

function fallbackFrom(orgId, { central, sample } = {}) {
  const centralTables = tablesForOrg(central, orgId)
  const centralProducts = centralTables.products ?? []
  if (centralProducts.length) {
    const normalized = normalizeOrgTables(orgId, centralTables)
    if (normalized.products.length) {
      return {
        source: 'central', live: true, tables: normalized, reason: 'Live data from the central Super Admin database',
        counts: countTables(normalized), errors: {},
      }
    }
  }
  const sampleTables = normalizeOrgTables(orgId, tablesForOrg(sample, orgId))
  return {
    source: 'sample', live: false, tables: sampleTables,
    reason: 'No organization or central database is connected — showing sample data',
    counts: countTables(sampleTables), errors: {},
  }
}

const metaFor = (orgId) => orgDatabase[orgId] ?? {}

const storeStrategy = (orgId, label) => ({
  fetch: fetchStoreTables,
  normalize: (id, tables) => normalizeOperationalTables(id, label, tables),
})

export const beverageAdapter = createAdapter(
  'beverage', 'Beverage', metaFor('beverage'), storeStrategy('beverage', 'Beverage'),
)
export const accessoriesAdapter = createAdapter(
  'accessories', 'Accessories', metaFor('accessories'), storeStrategy('accessories', 'Accessories'),
)
export const clothingAdapter = createAdapter('clothing', 'Clothing', metaFor('clothing'), {
  fetch: fetchClothingTables,
  normalize: (id, tables) => normalizeOperationalTables(id, 'Clothing', tables),
})

export const ORG_ADAPTERS = {
  beverage: beverageAdapter,
  accessories: accessoriesAdapter,
  clothing: clothingAdapter,
}
