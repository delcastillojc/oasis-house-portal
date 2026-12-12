import { Menu, RotateCcw } from 'lucide-react'
import { useApp } from '../../context/useApp'
import { ORGS, ORG_IDS } from '../../lib/constants'
import { VIEWS, hashFor, viewAllowed } from '../../lib/nav'
import { Badge, Button, SelectField } from '../ui'
import { cx } from '../../lib/format'

export default function Topbar({ onMenu }) {
  const { org, view, sub, cube, filters, patchFilters, resetFilters, filtersActive, categoryOptions } = useApp()
  const v = VIEWS.find((x) => x.id === view)
  const latest = cube?.years.at(-1)
  const sources = cube ? Object.values(cube.report.orgs) : []
  const live = sources.filter((o) => o.live).length
  const badge = !cube ? null : live === 0 ? { tone: 'warn', text: 'Sample data' } : live === sources.length ? { tone: 'good', text: 'Live · Supabase' } : { tone: 'info', text: `Mixed · ${live}/${sources.length} live` }
  const grouped = org === 'all' ? ORG_IDS.map((id) => ({ id, cats: categoryOptions.filter((c) => c.orgId === id) })) : null

  return (
    <header className="z-20 border-b lg:sticky lg:top-0 border-mist-200 bg-white/92 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenu} className="-ml-1.5 rounded-lg p-1.5 text-ink-700 hover:bg-mist-100 lg:hidden" aria-label="Open menu"><Menu className="size-5" /></button>
        <p className="flex items-center gap-2 text-sm text-ink-600">
          <span className="size-2.5 rounded-full" style={{ background: ORGS[org].color }} />
          <span className="font-medium text-ink-900">{ORGS[org].name}</span>
          <span className="text-ink-300" aria-hidden>/</span>
          <span>{v.label}</span>
        </p>

        {view !== 'data' && cube && (
          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
            <SelectField label="Year" value={filters.year} onChange={(val) => patchFilters({ year: val === 'all' ? 'all' : Number(val) === latest ? 'latest' : Number(val) })}>
              <option value="all">All years</option>
              {cube.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </SelectField>
            <SelectField label="Quarter" value={filters.quarter} onChange={(val) => patchFilters({ quarter: val === 'all' ? 'all' : Number(val) })}>
              <option value="all">All quarters</option>
              {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
            </SelectField>
            <SelectField label="Category" value={filters.category} onChange={(val) => patchFilters({ category: val })} className="max-w-[260px]">
              <option value="all">All categories</option>
              {grouped
                ? grouped.map((g) => <optgroup key={g.id} label={ORGS[g.id].short}>{g.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)
                : categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
            {filtersActive && <Button icon={RotateCcw} onClick={resetFilters}>Reset</Button>}
          </div>
        )}
        {badge && (
          <a href={hashFor(org, 'data')} title="Open data source status"><Badge tone={badge.tone}>{badge.text}</Badge></a>
        )}
      </div>

      {/* Organization switcher for screens without the sidebar */}
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-2.5 sm:px-6 lg:hidden" role="group" aria-label="Organization switcher">
        {['all', ...ORG_IDS].map((id) => {
          const target = viewAllowed(v, id) ? view : 'overview'
          return (
            <a key={id} href={hashFor(id, target, sub)} aria-current={org === id ? 'page' : undefined}
              className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[13px] font-medium', org === id ? 'border-ink-800 bg-ink-800 text-white' : 'border-mist-300 text-ink-600')}>
              <span className="size-2 rounded-full" style={{ background: ORGS[id].color, outline: org === id ? '1.5px solid rgba(255,255,255,.6)' : 'none' }} />
              {id === 'all' ? 'All' : ORGS[id].short}
            </a>
          )
        })}
      </div>
    </header>
  )
}
