import { useMemo } from 'react'
import { LogOut, X } from 'lucide-react'
import { useApp } from '../../context/useApp'
import { useAuth } from '../../context/useAuth'
import { ORGS, ORG_IDS } from '../../lib/constants'
import { VIEWS, hashFor, viewAllowed } from '../../lib/nav'
import { stockSummary } from '../../services/analytics'
import { cx } from '../../lib/format'

export default function Sidebar({ open, onClose }) {
  const { org, view, sub, cube } = useApp()
  const { user, signOut } = useAuth()
  const initials = (user?.name ?? user?.email ?? 'SA').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('')
  const alerts = useMemo(() => {
    const by = Object.fromEntries(ORG_IDS.map((id) => [id, cube ? stockSummary(cube.stock.filter((s) => s.orgId === id)).alerts : 0]))
    by.all = Object.values(by).reduce((a, b) => a + b, 0)
    return by
  }, [cube])

  const currentView = VIEWS.find((v) => v.id === view)
  const targetFor = (id) => (viewAllowed(currentView, id) ? view : 'overview')
  const main = VIEWS.filter((v) => !v.footer && viewAllowed(v, org))
  const footer = VIEWS.filter((v) => v.footer)

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-ink-950/50 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={cx('fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col bg-ink-900 text-ink-200 transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full')}
        aria-label="Primary"
      >
        <div className="flex items-center gap-3 px-5 pb-4 pt-5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
          <div className="leading-tight">
            <p className="font-display text-[17px] font-semibold text-white">Oasis House</p>
            <p className="text-xs text-ink-300">Super Admin Portal</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto rounded-lg p-1.5 text-ink-300 hover:bg-white/10 lg:hidden" aria-label="Close menu"><X className="size-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Workspace and navigation">
          <p className="px-2 pb-1.5 pt-2 text-[13px] text-ink-400">Workspace</p>
          <ul className="space-y-0.5">
            {['all', ...ORG_IDS].map((id) => {
              const o = ORGS[id]
              const active = org === id
              return (
                <li key={id}>
                  <a
                    href={hashFor(id, targetFor(id), sub)} onClick={onClose} aria-current={active ? 'page' : undefined}
                    className={cx('flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors', active ? 'bg-white/12 text-white' : 'hover:bg-white/6')}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: o.color, boxShadow: id === 'all' ? 'inset 0 0 0 1.5px rgba(255,255,255,0.35)' : undefined }}>
                      <span className="size-2 rounded-full bg-white/90" />
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium">{id === 'all' ? 'All organizations' : o.short}</span>
                      <span className="block truncate text-xs text-ink-400">{o.blurb}</span>
                    </span>
                    {alerts[id] > 0 && <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums text-ink-200" title="Low-stock and stock-out SKUs">{alerts[id]}</span>}
                  </a>
                </li>
              )
            })}
          </ul>

          <p className="px-2 pb-1.5 pt-5 text-[13px] text-ink-400">{org === 'all' ? 'Consolidated view' : `${ORGS[org].short} workspace`}</p>
          <ul className="space-y-0.5">
            {main.map((v) => (
              <NavLink key={v.id} v={v} href={hashFor(org, v.id)} active={view === v.id} onClick={onClose} />
            ))}
          </ul>
        </nav>

        <div className="border-t border-white/10 px-3 py-3">
          <ul>{footer.map((v) => <NavLink key={v.id} v={v} href={hashFor(org, v.id)} active={view === v.id} onClick={onClose} />)}</ul>
          <div className="mt-2 flex items-center gap-3 rounded-xl px-2.5 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white">{initials}</span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-medium text-white" title={user?.name ?? 'Super Administrator'}>{user?.name ?? 'Super Administrator'}</span>
              <span className="block truncate text-xs text-ink-400" title={user?.email ?? 'No email'}>{user?.email ?? 'No email'}</span>
            </span>
          </div>
          <button
            type="button" onClick={signOut}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm text-ink-200 transition-colors hover:bg-white/6 hover:text-white"
          >
            <LogOut className="size-[18px] shrink-0" aria-hidden />
            Log out
          </button>
        </div>
      </aside>
    </>
  )
}

function NavLink({ v, href, active, onClick }) {
  const Icon = v.icon
  return (
    <li>
      <a href={href} onClick={onClick} aria-current={active ? 'page' : undefined}
        className={cx('flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors', active ? 'bg-white/12 font-medium text-white' : 'hover:bg-white/6 hover:text-white')}>
        <Icon className="size-[18px] shrink-0" aria-hidden />
        {v.label}
      </a>
    </li>
  )
}
