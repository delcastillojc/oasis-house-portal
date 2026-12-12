import { useMemo } from 'react'
import { AlertTriangle, ArrowRight, Clock, PackageX, TrendingDown } from 'lucide-react'
import { useApp } from '../context/useApp'
import { ORGS, ORG_IDS } from '../lib/constants'
import { hashFor } from '../lib/nav'
import { attentionItems, kpis, orgMetrics, pctDelta, productPerformance } from '../services/analytics'
import { int, pct, peso } from '../lib/format'
import { Badge, Card, EmptyState, KpiCard, OrgBadge, PageHeader, ProgressBar, RankList } from '../components/ui'
import TrendCard from '../components/TrendCard'

const ICONS = { out: PackageX, low: TrendingDown, delayed: Clock, overdue: AlertTriangle }
const ICON_TONE = { out: 'bg-[#FBE4E2] text-[#A32B2B]', delayed: 'bg-[#FBE4E2] text-[#A32B2B]', overdue: 'bg-[#FBE4E2] text-[#A32B2B]', low: 'bg-[#FBF0D2] text-[#7A5600]' }

export function KpiRow({ k, compact }) {
  const { cur, prev, stock } = k
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
      <KpiCard compact={compact} label="Net sales" value={peso(cur.revenue, true)} delta={prev ? pctDelta(cur.revenue, prev.revenue) : null} sub={prev ? 'vs prior period' : ''} />
      <KpiCard compact={compact} label="Units sold" value={int(cur.units, true)} delta={prev ? pctDelta(cur.units, prev.units) : null} sub={prev ? 'vs prior period' : ''} />
      <KpiCard compact={compact} label="Gross margin" value={pct(cur.margin)} delta={prev ? cur.margin - prev.margin : null} deltaKind="pts" sub={prev ? 'vs prior period' : ''} />
      <KpiCard compact={compact} label="Active SKUs" value={int(stock.skus)} sub={`${stock.ok} healthy`} />
      <KpiCard compact={compact} label="Low-stock alerts" value={int(stock.low)} tone={stock.low ? 'warn' : 'good'} sub="At or below reorder point" />
      <KpiCard compact={compact} label="Stock-outs" value={int(stock.out)} tone={stock.out ? 'bad' : 'good'} sub="Zero units on hand" />
    </div>
  )
}

function OrgCard({ id, k, metrics, share }) {
  const o = ORGS[id]
  const href = hashFor(id, 'overview')
  return (
    <article className="flex flex-col rounded-2xl border border-mist-200 bg-white p-5">
      <header className="flex items-center gap-2.5">
        <span className="size-3 rounded-full" style={{ background: o.color }} />
        <h3 className="font-display text-[17px] font-semibold text-ink-900">{o.name}</h3>
      </header>
      <p className="mt-4 font-display text-[28px] font-semibold leading-none tabular-nums text-ink-900">{peso(k.cur.revenue, true)}</p>
      <div className="mt-1.5 flex items-center gap-2 text-[13px] text-ink-500">
        {k.prev ? <span className={pctDelta(k.cur.revenue, k.prev.revenue) >= 0 ? 'font-medium text-[#12683F]' : 'font-medium text-[#A32B2B]'}>{pctDelta(k.cur.revenue, k.prev.revenue) >= 0 ? '+' : '−'}{Math.abs(pctDelta(k.cur.revenue, k.prev.revenue) * 100).toFixed(1)}%</span> : null}
        <span>{pct(share, 0)} of consolidated sales</span>
      </div>
      <ProgressBar value={share} color={o.color} className="mt-2" />
      <dl className="mt-4 space-y-2.5 border-t border-mist-100 pt-4">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-baseline justify-between gap-3 text-[13px]">
            <dt className="text-ink-500">{m.label}<span className="block text-xs text-ink-400">{m.sub}</span></dt>
            <dd className={`text-right font-medium tabular-nums ${m.tone === 'bad' ? 'text-[#A32B2B]' : m.tone === 'warn' ? 'text-[#7A5600]' : 'text-ink-900'}`}>{m.value}</dd>
          </div>
        ))}
      </dl>
      <footer className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        <Badge tone={k.stock.low ? 'warn' : 'good'}>{k.stock.low} low stock</Badge>
        <Badge tone={k.stock.out ? 'bad' : 'good'}>{k.stock.out} stock-out</Badge>
        <a href={href} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-800 px-3.5 text-[13px] font-medium text-white hover:bg-ink-700">
          Open workspace <ArrowRight className="size-4" aria-hidden />
        </a>
      </footer>
    </article>
  )
}

function Attention({ scope }) {
  const { cube } = useApp()
  const { items, total } = useMemo(() => attentionItems(cube, scope), [cube, scope])
  return (
    <Card title="Needs attention" subtitle={total ? `${total} open issues — most urgent first` : undefined} className="h-full">
      {items.length === 0 ? <EmptyState title="Nothing needs attention" body="No stock-outs, late supplier deliveries or overdue orders in this scope." /> : (
        <ul className="-mx-2 divide-y divide-mist-100">
          {items.map((i) => {
            const Icon = ICONS[i.type]
            return (
              <li key={i.id}>
                <a href={hashFor(i.orgId, i.view)} className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-mist-50">
                  <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${ICON_TONE[i.type]}`}><Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium leading-snug text-ink-900">{i.title}</span>
                    <span className="block text-xs text-ink-500">{i.detail}</span>
                  </span>
                  <span className="mt-0.5 hidden sm:block"><OrgBadge orgId={i.orgId} /></span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export default function Overview() {
  const { cube, scope, org, periodText } = useApp()
  const k = useMemo(() => kpis(cube, scope), [cube, scope])
  const orgs = useMemo(() => (org === 'all' ? ORG_IDS.map((id) => ({ id, k: kpis(cube, { ...scope, org: id }), m: orgMetrics(cube, id, scope) })) : []), [cube, scope, org])
  const perf = useMemo(() => (org === 'all' ? [] : productPerformance(cube, scope)), [cube, scope, org])
  const metrics = useMemo(() => (org === 'all' ? [] : orgMetrics(cube, org, scope)), [cube, scope, org])
  const totalRevenue = orgs.reduce((a, o) => a + o.k.cur.revenue, 0)

  const byRevenue = [...perf].sort((a, b) => b.revenue - a.revenue)
  const toRank = (r) => ({ key: r.id, label: r.name, value: r.revenue, sub: `${r.category} · ${int(r.units)} units` })

  return (
    <>
      <PageHeader
        title={org === 'all' ? 'Consolidated overview' : `${ORGS[org].short} overview`}
        subtitle={`${org === 'all' ? 'All three organizations' : ORGS[org].name} · ${periodText}${scope.category !== 'all' ? ` · ${cube.categories.find((c) => c.id === scope.category)?.name}` : ''}`}
        orgId={org === 'all' ? undefined : org}
      />
      <KpiRow k={k} />

      {org === 'all' ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {orgs.map((o) => <OrgCard key={o.id} id={o.id} k={o.k} metrics={o.m} share={totalRevenue ? o.k.cur.revenue / totalRevenue : 0} />)}
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {metrics.map((m) => <KpiCard key={m.label} compact label={m.label} value={m.value} sub={m.sub} tone={m.tone ?? 'neutral'} />)}
        </div>
      )}

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <TrendCard title={org === 'all' ? 'Sales by organization' : 'Sales by category'} subtitle={periodText} />
        <Attention scope={scope} />
      </div>

      {org !== 'all' && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card title="Best sellers" subtitle="Top 5 products by net sales"><RankList rows={byRevenue.slice(0, 5).map(toRank)} valueFormat={(v) => peso(v, true)} color={ORGS[org].color} /></Card>
          <Card title="Slowest movers" subtitle="Bottom 5 products by net sales"><RankList rows={byRevenue.slice(-5).reverse().map(toRank)} valueFormat={(v) => peso(v, true)} color="#8A9DA1" /></Card>
        </div>
      )}
      {org === 'all' && (
        <p className="mt-4 text-[13px] text-ink-500">Stock alerts are current as of today and ignore the period filter. Open a workspace to manage its catalog, restocking or fulfillment.</p>
      )}
    </>
  )
}
