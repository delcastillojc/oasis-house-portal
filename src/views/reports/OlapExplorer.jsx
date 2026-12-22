import { useMemo, useState } from 'react'
import { ChevronRight, Download, Filter, RotateCcw, X } from 'lucide-react'
import { useApp } from '../../context/useApp'
import { MEASURES, ORGS, ORG_IDS } from '../../lib/constants'
import { DIMENSIONS, HIERARCHIES, dimLabelFor, drill, measureOf, pivot, scopedFacts, selectedMonths, summarize } from '../../services/analytics'
import { downloadCsv, formatMeasure, int, pct, peso } from '../../lib/format'
import { Button, Card, Chip, EmptyState, ProgressBar, Segmented, SelectField } from '../../components/ui'
import DataTable from '../../components/ui/DataTable'

const heat = (v, max, color) => (v == null || !max ? undefined : { background: `color-mix(in srgb, ${color} ${Math.round((v / max) * 38)}%, white)` })
const NO_PATH = []

export default function OlapExplorer() {
  const { cube, scope, org } = useApp()
  const ctx = `${scope.org}|${scope.category}|${scope.period.year}|${scope.period.quarter}`
  const [nav, setNav] = useState({ ctx, path: [], slice: null })
  const [mode, setMode] = useState('drill')
  const [measure, setMeasure] = useState('revenue')
  const [hier, setHier] = useState('product')
  const [rowDim, setRowDim] = useState('category')
  const [colDim, setColDim] = useState('quarter')
  const [orgsInc, setOrgsInc] = useState(() => new Set(ORG_IDS))
  const [qInc, setQInc] = useState(() => new Set([1, 2, 3, 4]))

  // Drill path and slice reset automatically whenever a global filter changes.
  const path = useMemo(() => (nav.ctx === ctx ? nav.path : NO_PATH), [nav, ctx])
  const slice = useMemo(() => (nav.ctx === ctx ? nav.slice : null), [nav, ctx])
  const setPath = (p) => setNav({ ctx, path: p, slice })
  const setSlice = (s) => setNav({ ctx, path: [], slice: s })

  const kind = MEASURES[measure].kind
  const facts = useMemo(() => {
    let f = scopedFacts(cube, scope, selectedMonths(cube, scope.period))
    if (scope.org === 'all') f = f.filter((x) => orgsInc.has(x.orgId))
    f = f.filter((x) => qInc.has(x.quarter))
    if (slice) f = f.filter((x) => DIMENSIONS[slice.dim].get(x) === slice.key)
    return f
  }, [cube, scope, orgsInc, qInc, slice])

  const levels = useMemo(() => (hier === 'product' && org !== 'all' ? HIERARCHIES.product.levels.slice(1) : HIERARCHIES[hier].levels), [hier, org])
  const safePath = useMemo(() => path.slice(0, levels.length - 1), [path, levels])
  const d = useMemo(() => drill(facts, levels, safePath, measure), [facts, levels, safePath, measure])
  const pv = useMemo(() => pivot(facts, rowDim, colDim, measure), [facts, rowDim, colDim, measure])
  const total = useMemo(() => summarize(facts), [facts])

  const toggle = (set, setter, value, min = 1) => {
    const next = new Set(set)
    if (next.has(value)) { if (next.size > min) next.delete(value) } else next.add(value)
    setter(next)
  }
  const dimOptions = Object.entries(DIMENSIONS).filter(([id]) => id !== 'org' || org === 'all')
  const resetAll = () => { setNav({ ctx, path: [], slice: null }); setOrgsInc(new Set(ORG_IDS)); setQInc(new Set([1, 2, 3, 4])) }
  const diced = orgsInc.size < 3 || qInc.size < 4

  const drillColumns = [
    {
      key: 'key', label: DIMENSIONS[d.dim].label, value: (r) => dimLabelFor(d.dim, r.key),
      render: (r) => d.isLeaf ? <span className="font-medium text-ink-900">{dimLabelFor(d.dim, r.key)}</span> : (
        <button type="button" onClick={() => setPath([...safePath, r.key])} className="inline-flex items-center gap-1 font-medium text-ink-900 underline decoration-mist-300 underline-offset-4 hover:decoration-ink-700">
          {dimLabelFor(d.dim, r.key)}<ChevronRight className="size-3.5" aria-hidden />
        </button>),
    },
    { key: 'value', label: MEASURES[measure].label, align: 'right', value: (r) => r.value, render: (r) => formatMeasure(kind, r.value, false) },
    { key: 'share', label: 'Share', align: 'right', value: (r) => r.share, render: (r) => (r.share == null ? '—' : <span className="inline-flex items-center justify-end gap-2"><ProgressBar value={r.share} className="w-16" />{pct(r.share, 0)}</span>) },
    { key: 'units', label: 'Units', align: 'right', value: (r) => r.units, render: (r) => int(r.units) },
    { key: 'margin', label: 'Margin', align: 'right', value: (r) => r.margin, render: (r) => pct(r.margin) },
    { key: 'slice', label: 'Slice', sortable: false, csv: false, search: false, value: () => '', render: (r) => <button type="button" onClick={() => setSlice({ dim: d.dim, key: r.key })} className="inline-flex items-center gap-1 text-[13px] text-ink-600 hover:text-ink-900"><Filter className="size-3.5" aria-hidden />Slice</button> },
  ]

  const exportPivot = () => {
    const columns = [
      { label: DIMENSIONS[rowDim].label, value: (r) => (r.key === '__total__' ? 'Total' : dimLabelFor(rowDim, r.key)) },
      ...pv.cols.map((c, i) => ({ label: dimLabelFor(colDim, c), value: (r) => r.cells[i] ?? '' })),
      { label: 'Total', value: (r) => r.total },
    ]
    const totalRow = { key: '__total__', cells: pv.colTotals, total: pv.grand }
    downloadCsv(`oasis-pivot-${rowDim}-by-${colDim}.csv`, columns, [...pv.rows, totalRow])
  }

  return (
    <div className="space-y-4">
      <Card bodyClassName="space-y-3.5 pt-5">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="View" value={mode} onChange={setMode} options={[{ value: 'drill', label: 'Drill-down' }, { value: 'pivot', label: 'Pivot table' }]} />
          <SelectField label="Measure" value={measure} onChange={setMeasure}>{Object.entries(MEASURES).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}</SelectField>
          {mode === 'drill' ? (
            <Segmented label="Hierarchy" value={hier} onChange={(h) => { setHier(h); setPath([]) }} options={Object.entries(HIERARCHIES).map(([value, h]) => ({ value, label: h.label }))} />
          ) : (
            <>
              <SelectField label="Rows" value={rowDim} onChange={setRowDim}>{dimOptions.filter(([id]) => id !== colDim).map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}</SelectField>
              <SelectField label="Columns" value={colDim} onChange={setColDim}>{dimOptions.filter(([id]) => id !== rowDim && id !== 'product').map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}</SelectField>
            </>
          )}
          {(slice || diced || safePath.length > 0) && <Button icon={RotateCcw} onClick={resetAll} className="ml-auto">Reset exploration</Button>}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-mist-100 pt-3.5">
          <span className="text-[13px] text-ink-500">Dice</span>
          {org === 'all' && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Include organizations">
              {ORG_IDS.map((id) => <Chip key={id} color={ORGS[id].color} active={orgsInc.has(id)} onClick={() => toggle(orgsInc, setOrgsInc, id)}>{ORGS[id].short}</Chip>)}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Include quarters of the year">
            {[1, 2, 3, 4].map((q) => <Chip key={q} active={qInc.has(q)} onClick={() => toggle(qInc, setQInc, q)}>Q{q}</Chip>)}
          </div>
          {slice && (
            <button type="button" onClick={() => setSlice(null)} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#E3EEF8] px-3 py-1 text-[13px] font-medium text-[#1F4E86]">
              Slice: {DIMENSIONS[slice.dim].label} = {dimLabelFor(slice.dim, slice.key)}<X className="size-3.5" aria-label="Remove slice" />
            </button>
          )}
        </div>
        <p className="text-xs text-ink-500">Drill down by selecting a row, roll up with the breadcrumb. Slice fixes one dimension to one value; dice keeps only the organizations and quarters you pick. Global filters in the top bar apply first.</p>
      </Card>

      {facts.length === 0 ? <EmptyState title="No data for this slice and dice" body="Re-include a quarter or organization, or reset the exploration." action={<Button onClick={resetAll}>Reset exploration</Button>} /> : mode === 'drill' ? (
        <Card title={`${MEASURES[measure].label} by ${DIMENSIONS[d.dim].label.toLowerCase()}`} subtitle={`${formatMeasure(kind, measureOf(total, measure), false)} in total`}
          actions={
            <nav aria-label="Drill path" className="flex flex-wrap items-center gap-1 text-[13px]">
              <button type="button" disabled={!safePath.length} onClick={() => setPath([])} className="rounded-md px-1.5 py-0.5 font-medium text-ink-700 hover:bg-mist-100 disabled:text-ink-400 disabled:hover:bg-transparent">All</button>
              {safePath.map((p, i) => (
                <span key={`${p}-${i}`} className="flex items-center gap-1">
                  <ChevronRight className="size-3.5 text-ink-300" aria-hidden />
                  <button type="button" disabled={i === safePath.length - 1} onClick={() => setPath(safePath.slice(0, i + 1))} className="rounded-md px-1.5 py-0.5 font-medium text-ink-700 hover:bg-mist-100 disabled:text-ink-900 disabled:hover:bg-transparent">{dimLabelFor(levels[i], p)}</button>
                </span>
              ))}
            </nav>
          }
        >
          <DataTable columns={drillColumns} rows={d.nodes} rowKey={(r) => r.key} initialSort={{ key: 'value', dir: 'desc' }} pageSize={12} searchPlaceholder={`Search ${DIMENSIONS[d.dim].label.toLowerCase()}…`} exportName={`oasis-drilldown-${d.dim}`} emptyTitle="Nothing at this level" />
          <p className="mt-3 text-xs text-ink-500">{levels.map((l) => DIMENSIONS[l].label).join(' → ')}{d.isLeaf ? ' · lowest level reached — slice a row to isolate it.' : ''}</p>
        </Card>
      ) : (
        <Card
          title={`${MEASURES[measure].label}: ${DIMENSIONS[rowDim].label.toLowerCase()} × ${DIMENSIONS[colDim].label.toLowerCase()}`}
          subtitle="Select a row or column heading to slice on it. Shading shows relative size."
          actions={<Button icon={Download} onClick={exportPivot} disabled={!pv.rows.length}>Export CSV</Button>}
        >
          <div className="overflow-x-auto rounded-xl border border-mist-200">
            <table className="w-full min-w-max border-collapse text-[13px]">
              <thead className="bg-mist-50 text-ink-500">
                <tr>
                  <th scope="col" className="sticky left-0 bg-mist-50 px-3.5 py-2.5 text-left font-medium">{DIMENSIONS[rowDim].label}</th>
                  {pv.cols.map((c) => (
                    <th key={c} scope="col" className="px-3 py-2.5 text-right font-medium">
                      <button type="button" onClick={() => setSlice({ dim: colDim, key: c })} className="hover:text-ink-900 hover:underline" title="Slice on this column">{dimLabelFor(colDim, c)}</button>
                    </th>
                  ))}
                  <th scope="col" className="bg-mist-100 px-3.5 py-2.5 text-right font-medium text-ink-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {pv.rows.map((r) => (
                  <tr key={r.key} className="border-t border-mist-100">
                    <th scope="row" className="sticky left-0 bg-white px-3.5 py-2 text-left font-medium text-ink-900">
                      <button type="button" onClick={() => setSlice({ dim: rowDim, key: r.key })} className="text-left hover:underline" title="Slice on this row">{dimLabelFor(rowDim, r.key)}</button>
                    </th>
                    {r.cells.map((v, i) => <td key={pv.cols[i]} className="px-3 py-2 text-right tabular-nums text-ink-800" style={heat(measure === 'margin' ? null : v, pv.max, '#0E9AA7')}>{v == null ? '—' : formatMeasure(kind, v, false)}</td>)}
                    <td className="bg-mist-50 px-3.5 py-2 text-right font-medium tabular-nums text-ink-900">{formatMeasure(kind, r.total, false)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-mist-300 bg-mist-100 font-medium text-ink-900">
                  <th scope="row" className="sticky left-0 bg-mist-100 px-3.5 py-2.5 text-left">Total</th>
                  {pv.colTotals.map((v, i) => <td key={pv.cols[i]} className="px-3 py-2.5 text-right tabular-nums">{formatMeasure(kind, v, false)}</td>)}
                  <td className="px-3.5 py-2.5 text-right tabular-nums">{formatMeasure(kind, pv.grand, false)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {pv.hiddenRows > 0 && <p className="mt-3 text-xs text-ink-500">Showing the top {pv.rows.length} rows by {MEASURES[measure].label.toLowerCase()}; {pv.hiddenRows} more are included in the totals. Slice or drill to see them.</p>}
          <p className="mt-2 text-xs text-ink-500">{peso(total.revenue, true)} net sales across {int(facts.length)} product-month facts in this view.</p>
        </Card>
      )}
    </div>
  )
}
