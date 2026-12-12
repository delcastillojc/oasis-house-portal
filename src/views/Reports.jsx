import { useApp } from '../context/useApp'
import { ORGS } from '../lib/constants'
import { REPORT_TABS } from '../lib/nav'
import { PageHeader, Tabs } from '../components/ui'
import Trends from './reports/Trends'
import Compare from './reports/Compare'
import Products from './reports/Products'
import StockRisk from './reports/StockRisk'
import Operations from './reports/Operations'
import OlapExplorer from './reports/OlapExplorer'

const PANELS = { trends: Trends, compare: Compare, products: Products, stock: StockRisk, operations: Operations, olap: OlapExplorer }

export default function Reports() {
  const { org, sub, navigate, periodText } = useApp()
  const tab = sub ?? 'trends'
  const Panel = PANELS[tab]
  return (
    <>
      <PageHeader title="Reports & BI" subtitle={`${org === 'all' ? 'Cross-organization decision support' : ORGS[org].name} · ${periodText}`} orgId={org === 'all' ? undefined : org} />
      <Tabs label="Report type" tabs={REPORT_TABS} value={tab} onChange={(id) => navigate({ sub: id })} />
      <Panel />
    </>
  )
}
