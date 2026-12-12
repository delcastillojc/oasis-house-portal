import { useMemo, useState } from 'react'
import { useApp } from '../context/useApp'
import { trendSeries } from '../services/analytics'
import { MEASURES } from '../lib/constants'
import { Card, EmptyState, Segmented, SelectField } from './ui'
import TrendChart from './charts/TrendChart'

export default function TrendCard({ title = 'Sales trend', subtitle, defaultGranularity = 'month', showSplit = true, height = 300 }) {
  const { cube, scope, org } = useApp()
  const [granularity, setGranularity] = useState(defaultGranularity)
  const [measure, setMeasure] = useState('revenue')
  const [split, setSplit] = useState('auto')

  const { rows, series, mode } = useMemo(() => trendSeries(cube, scope, { granularity, split, measure }), [cube, scope, granularity, split, measure])
  const variant = measure === 'margin' ? 'line' : mode === 'total' ? 'bar' : granularity === 'quarter' ? 'stacked-bar' : 'area'

  return (
    <Card
      title={title} subtitle={subtitle}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SelectField label="Measure" value={measure} onChange={setMeasure}>
            {Object.entries(MEASURES).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}
          </SelectField>
          {showSplit && (
            <Segmented label="Breakdown" value={split} onChange={setSplit} size="sm"
              options={[{ value: 'auto', label: org === 'all' ? 'By organization' : 'By category' }, { value: 'total', label: 'Total' }]} />
          )}
          <Segmented label="Granularity" value={granularity} onChange={setGranularity} size="sm"
            options={[{ value: 'month', label: 'Monthly' }, { value: 'quarter', label: 'Quarterly' }]} />
        </div>
      }
    >
      {rows.length === 0 ? <EmptyState title="No sales in this selection" body="Widen the period or clear the category filter." /> : (
        <TrendChart data={rows} series={series} variant={variant} kind={MEASURES[measure].kind} height={height} label={`${MEASURES[measure].label} by ${granularity}`} />
      )}
    </Card>
  )
}
