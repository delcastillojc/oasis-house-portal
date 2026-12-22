import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppContext } from './appContext'
import { ORGS } from '../lib/constants'
import { VIEWS, REPORT_TABS, viewAllowed } from '../lib/nav'
import { loadDataset } from '../services/dataService'
import { buildCube, periodLabel } from '../services/analytics'

function parseHash() {
  const [org = 'all', view = 'overview', sub = null] = window.location.hash.replace(/^#\/?/, '').split('/')
  const o = ORGS[org] ? org : 'all'
  const v = VIEWS.find((x) => x.id === view && viewAllowed(x, o))?.id ?? 'overview'
  const s = v === 'reports' && REPORT_TABS.some((t) => t.id === sub) ? sub : null
  return { org: o, view: v, sub: s }
}

// One dataset load at a time. React StrictMode mounts effects twice in dev,
// and a reload click while a load is running joins the same request instead of
// firing a second set of Supabase queries.
let cubeRequest = null
function fetchCube() {
  if (cubeRequest) return cubeRequest
  cubeRequest = (async () => {
    try {
      const { raw, asOf, report } = await loadDataset()
      return { status: 'ready', cube: buildCube(raw, asOf, report), error: null }
    } catch (err) {
      return { status: 'error', cube: null, error: err?.message ?? String(err) }
    }
  })().finally(() => { cubeRequest = null })
  return cubeRequest
}

const DEFAULT_FILTERS = { year: 'latest', quarter: 'all', category: 'all' }

export function AppProvider({ children }) {
  const [route, setRoute] = useState(parseHash)
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [state, setState] = useState({ status: 'loading', cube: null, error: null })

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }))
    setState(await fetchCube())
  }, [])
  useEffect(() => {
    let alive = true
    fetchCube().then((next) => { if (alive) setState(next) })
    return () => { alive = false }
  }, [])

  const navigate = useCallback((patch) => {
    const cur = parseHash()
    const next = { ...cur, ...patch }
    if (patch.org && !patch.view) {
      const keep = VIEWS.find((v) => v.id === cur.view)
      if (!keep || !viewAllowed(keep, patch.org)) next.view = 'overview'
    }
    if (patch.view && patch.sub === undefined) next.sub = null
    const hash = `#/${[next.org, next.view, next.view === 'reports' ? next.sub : null].filter(Boolean).join('/')}`
    if (window.location.hash === hash) setRoute(parseHash())
    else window.location.hash = hash
    window.scrollTo({ top: 0 })
  }, [])

  const cube = state.cube
  const year = filters.year === 'latest' ? (cube ? cube.years.at(-1) : 'all') : filters.year
  const categoryOptions = useMemo(() => (cube ? cube.categories.filter((c) => route.org === 'all' || c.orgId === route.org) : []), [cube, route.org])
  const category = categoryOptions.some((c) => c.id === filters.category) ? filters.category : 'all'

  const scope = useMemo(
    () => ({ org: route.org, category, period: { year, quarter: filters.quarter } }),
    [route.org, category, year, filters.quarter],
  )

  const patchFilters = useCallback((p) => setFilters((f) => ({ ...f, ...p })), [])
  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), [])
  const filtersActive = category !== 'all' || filters.quarter !== 'all' || filters.year !== 'latest'

  const value = useMemo(() => ({
    ...route, navigate, cube, status: state.status, error: state.error, reload,
    scope, filters: { year, quarter: filters.quarter, category }, patchFilters, resetFilters, filtersActive,
    categoryOptions, periodText: periodLabel(scope.period),
  }), [route, navigate, cube, state, reload, scope, year, filters.quarter, category, patchFilters, resetFilters, filtersActive, categoryOptions])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
