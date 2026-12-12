import { useMemo, useState } from 'react'
import { useApp } from '../../context/useApp'
import { MEASURES, ORGS } from '../../lib/constants'
import { productPerformance } from '../../services/analytics'
import { formatMeasure } from '../../lib/format'
import { Card, RankList, SegmentedGroup } from '../../components/ui'

export default function Products() {
  const { cube, scope, org } = useApp()
  const [by, setBy] = useState('revenue')
  const [n, setN] = useState(5)
  const perf = useMemo(() => productPerformance(cube, scope), [cube, scope])
  const sorted = useMemo(() => [...perf].sort((a, b) => b[by] - a[by] || a.name.localeCompare(b.name)), [perf, by])
  const kind = MEASURES[by].kind
  const toRow = (p) => ({
    key: p.id, label: p.name, value: p[by], color: org === 'all' ? ORGS[p.orgId].color : undefined,
    sub: `${org === 'all' ? `${ORGS[p.orgId].short} · ` : ''}${p.category}${p.status === 'out' ? ' · currently out of stock' : p.status === 'low' ? ' · low stock' : ''}`,
  })
  const controls = <SegmentedGroup by={by} setBy={setBy} n={n} setN={setN} />
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">{controls}</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Top ${n} products`} subtitle={`Highest ${MEASURES[by].label.toLowerCase()} in the selected period`}>
          <RankList rows={sorted.slice(0, n).map(toRow)} valueFormat={(v) => formatMeasure(kind, v)} color={org === 'all' ? '#12343B' : ORGS[org].color} />
        </Card>
        <Card title={`Slowest ${n} products`} subtitle="Candidates to discount, bundle or retire — stock status shown where it matters">
          <RankList rows={sorted.slice(-n).reverse().map(toRow)} valueFormat={(v) => formatMeasure(kind, v)} color="#8A9DA1" />
        </Card>
      </div>
    </div>
  )
}
