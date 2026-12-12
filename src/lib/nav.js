import { LayoutDashboard, ChartColumn, Boxes, ReceiptText, Truck, PackageCheck, Database } from 'lucide-react'

export const VIEWS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports & BI', icon: ChartColumn },
  { id: 'catalog', label: 'Catalog & stock', icon: Boxes },
  { id: 'sales', label: 'Sales', icon: ReceiptText },
  { id: 'restocking', label: 'Suppliers & restocking', icon: Truck, orgs: ['beverage'] },
  { id: 'fulfillment', label: 'Orders & fulfillment', icon: PackageCheck, orgs: ['clothing'] },
  { id: 'data', label: 'Data source', icon: Database, footer: true },
]

export const REPORT_TABS = [
  { id: 'trends', label: 'Trends' },
  { id: 'compare', label: 'Comparison' },
  { id: 'products', label: 'Top & slowest' },
  { id: 'stock', label: 'Stock risk' },
  { id: 'operations', label: 'Operations' },
  { id: 'olap', label: 'OLAP explorer' },
]

export const viewAllowed = (view, org) => !view.orgs || view.orgs.includes(org)

export const hashFor = (org, view, sub) => `#/${[org, view, view === 'reports' ? sub : null].filter(Boolean).join('/')}`
