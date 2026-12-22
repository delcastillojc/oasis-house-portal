import { Suspense, lazy, useEffect, useState } from 'react'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './context/useAuth'
import { AppProvider } from './context/AppProvider'
import { useApp } from './context/useApp'
import Sidebar from './components/layout/Sidebar'
import Topbar from './components/layout/Topbar'
import { Button, Skeleton } from './components/ui'
const Landing = lazy(() => import('./views/Landing'))
const Overview = lazy(() => import('./views/Overview'))
const Reports = lazy(() => import('./views/Reports'))
const Catalog = lazy(() => import('./views/Catalog'))
const Sales = lazy(() => import('./views/Sales'))
const Restocking = lazy(() => import('./views/Restocking'))
const Fulfillment = lazy(() => import('./views/Fulfillment'))
const DataSource = lazy(() => import('./views/DataSource'))

const VIEW_COMPONENTS = { overview: Overview, reports: Reports, catalog: Catalog, sales: Sales, restocking: Restocking, fulfillment: Fulfillment, data: DataSource }

function Content() {
  const { view, org, sub, status, error, cube, reload } = useApp()
  if (status === 'error') {
    return (
      <div className="rounded-2xl border border-mist-200 bg-white p-8 text-center">
        <p className="font-display text-lg font-semibold">The portal couldn’t load its data</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">{error}</p>
        <Button className="mt-4" variant="primary" onClick={reload}>Try again</Button>
      </div>
    )
  }
  if (!cube) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="flex items-center gap-2.5 text-sm text-ink-500" role="status">
          <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-mist-300 border-t-ink-700" aria-hidden />
          Loading live data from the central database and the three store databases. This can take a few seconds.
        </div>
        <Skeleton className="h-9 w-72" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <div className="grid gap-4 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
        <Skeleton className="h-80" />
      </div>
    )
  }
  const View = VIEW_COMPONENTS[view]
  // Keying on org/view resets local state (chips, search, tabs) when you switch workspaces.
  return (
    <Suspense fallback={<div className="space-y-4" aria-busy="true"><Skeleton className="h-9 w-64" /><Skeleton className="h-72" /></div>}>
      <View key={`${org}/${view}/${sub ?? ''}`} />
    </Suspense>
  )
}

function Shell() {
  const [menu, setMenu] = useState(false)
  const { org, view } = useApp()
  useEffect(() => { document.title = `Oasis House · ${org === 'all' ? 'Super Admin' : org[0].toUpperCase() + org.slice(1)} · ${view}` }, [org, view])
  return (
    <div className="flex min-h-screen">
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="min-w-0 flex-1">
        <Topbar onMenu={() => setMenu(true)} />
        <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
          <Content />
        </main>
      </div>
    </div>
  )
}

/**
 * The public storefront is the default entry screen. The Super Admin portal
 * mounts only after a successful owner sign-in, with the earlier AppProvider
 * data load kept intact.
 */
function Gate() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-sand-50" />}>
        <Landing />
      </Suspense>
    )
  }
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
