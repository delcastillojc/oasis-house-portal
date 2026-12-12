export const ORG_IDS = ['beverage', 'accessories', 'clothing']

export const ORGS = {
  all: { id: 'all', name: 'All organizations', short: 'Consolidated', color: '#12343B', blurb: '3 organizations' },
  beverage: { id: 'beverage', name: 'Oasis House Beverage', short: 'Beverage', color: '#0E9AA7', blurb: 'Drinks, suppliers & restocking' },
  accessories: { id: 'accessories', name: 'Oasis House Accessories', short: 'Accessories', color: '#7C5CD6', blurb: 'Catalog, stock & checkout sales' },
  clothing: { id: 'clothing', name: 'Oasis House Clothing', short: 'Clothing', color: '#D6457A', blurb: 'Apparel, warehouses & fulfillment' },
}

export const MEASURES = {
  revenue: { label: 'Net sales', kind: 'currency' },
  units: { label: 'Units sold', kind: 'number' },
  profit: { label: 'Gross profit', kind: 'currency' },
  margin: { label: 'Gross margin', kind: 'percent' },
}

export const PALETTE = ['#0E9AA7', '#7C5CD6', '#D6457A', '#E39B1C', '#2F9E6B', '#3B6FD4', '#C0502B', '#6B7C85']

export const STATUS_META = {
  ok: { label: 'Healthy', tone: 'good' },
  low: { label: 'Low stock', tone: 'warn' },
  out: { label: 'Stock-out', tone: 'bad' },
}
