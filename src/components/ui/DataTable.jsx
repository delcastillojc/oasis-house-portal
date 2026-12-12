import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { cx, downloadCsv } from '../../lib/format'
import { Button, EmptyState } from './index'

function compare(a, b) {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true })
}

/**
 * columns: [{ key, label, value(row), render?(row), align?: 'right', sortable?: false, search?: false }]
 * `value` drives sorting, searching and CSV export; `render` only changes how the cell looks.
 */
export default function DataTable({ columns, rows, rowKey, initialSort, pageSize = 10, searchPlaceholder = 'Search…', exportName, emptyTitle = 'No matching rows', emptyBody = 'Try a different search or clear a filter.', toolbar, onRowClick, searchable = true }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(initialSort ?? null)
  const [page, setPage] = useState(0)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    let out = rows
    if (q) out = out.filter((r) => columns.some((c) => c.search !== false && String(c.value(r) ?? '').toLowerCase().includes(q)))
    if (sort) {
      const col = columns.find((c) => c.key === sort.key)
      if (col) out = [...out].sort((a, b) => compare(col.value(a), col.value(b)) * (sort.dir === 'asc' ? 1 : -1))
    }
    return out
  }, [rows, query, sort, columns])

  const pages = Math.max(1, Math.ceil(visible.length / pageSize))
  const current = Math.min(page, pages - 1)
  const slice = visible.slice(current * pageSize, current * pageSize + pageSize)

  const toggleSort = (key) => {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }))
    setPage(0)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {searchable && <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
          <input
            type="search" value={query} placeholder={searchPlaceholder} aria-label="Search table"
            onChange={(e) => { setQuery(e.target.value); setPage(0) }}
            className="h-9 w-full rounded-lg border border-mist-300 bg-white pl-8 pr-3 text-[13px] placeholder:text-ink-400"
          />
        </label>}
        {toolbar}
        {exportName && (
          <Button icon={Download} className="ml-auto" onClick={() => downloadCsv(`${exportName}.csv`, columns.filter((c) => c.csv !== false), visible)}>
            Export CSV
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState title={emptyTitle} body={emptyBody} action={query && <Button onClick={() => setQuery('')}>Clear search</Button>} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-mist-200">
          <table className="w-full min-w-max text-left text-[13px]">
            <thead className="bg-mist-50 text-ink-500">
              <tr>
                {columns.map((c) => {
                  const active = sort?.key === c.key
                  return (
                    <th key={c.key} scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cx('px-3.5 py-2.5 font-medium', c.align === 'right' && 'text-right')}>
                      {c.sortable === false ? c.label : (
                        <button type="button" onClick={() => toggleSort(c.key)} className={cx('inline-flex items-center gap-1 hover:text-ink-900', active && 'text-ink-900')}>
                          {c.label}
                          {active && (sort.dir === 'asc' ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                        </button>
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-mist-100">
              {slice.map((r) => (
                <tr
                  key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cx('bg-white', onRowClick && 'cursor-pointer hover:bg-mist-50')}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cx('px-3.5 py-2.5 align-middle tabular-nums text-ink-800', c.align === 'right' && 'text-right')}>
                      {c.render ? c.render(r) : (c.value(r) ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visible.length > pageSize && (
        <div className="mt-3 flex items-center justify-between text-[13px] text-ink-500">
          <span className="tabular-nums">{current * pageSize + 1}–{Math.min(visible.length, (current + 1) * pageSize)} of {visible.length}</span>
          <div className="flex gap-1.5">
            <Button icon={ChevronLeft} disabled={current === 0} onClick={() => setPage(current - 1)} className="px-2.5"><span className="sr-only">Previous page</span></Button>
            <Button icon={ChevronRight} disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="px-2.5"><span className="sr-only">Next page</span></Button>
          </div>
        </div>
      )}
    </div>
  )
}
