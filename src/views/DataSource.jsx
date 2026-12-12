import { CheckCircle2, CircleAlert, ExternalLink, RefreshCw } from 'lucide-react'
import { useApp } from '../context/useApp'
import { ORGS, ORG_IDS } from '../lib/constants'
import { TABLES } from '../services/dataService'
import { Badge, Button, Card, PageHeader } from '../components/ui'
import { dateLabel, int } from '../lib/format'

export default function DataSource() {
  const { cube, reload, status } = useApp()
  const r = cube.report
  return (
    <>
      <PageHeader
        title="Data source" subtitle="Where each organization’s numbers come from"
        actions={<Button icon={RefreshCw} onClick={reload} disabled={status === 'loading'}>{status === 'loading' ? 'Reloading…' : 'Reload from Supabase'}</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {ORG_IDS.map((id) => {
          const o = r.orgs[id]
          const label = o.source === 'supabase' ? 'Live · Org database' : o.source === 'central' ? 'Live · Central DB' : 'Sample data'
          const orgErrors = o.errors && typeof o.errors === 'object' ? Object.entries(o.errors) : []
          return (
            <Card key={id} title={ORGS[id].name}>
              <Badge tone={o.live ? 'good' : 'warn'}>{label}</Badge>
              <p className="mt-2 text-[13px] text-ink-500">{o.reason}.</p>
              <p className="mt-1 text-[13px] text-ink-500">{int(cube.products.filter((p) => p.orgId === id).length)} products · {int(cube.facts.filter((f) => f.orgId === id).length)} sales facts</p>
              <p className="mt-2 text-xs text-ink-400">
                {o.configured ? `Org project ${o.host}` : 'Org Supabase project not set yet'}
              </p>
              {orgErrors.length > 0 && (
                <div className="mt-3 rounded-lg bg-[#FBE4E2] px-3 py-2 text-[13px] text-[#A32B2B]">
                  <p className="font-medium">Supabase read errors on this project</p>
                  <ul className="mt-1 space-y-1">
                    {orgErrors.map(([table, message]) => (
                      <li key={table}><code className="font-medium">{table}</code>: {message}</li>
                    ))}
                  </ul>
                </div>
              )}
              {o.appUrl && (
                <a href={o.appUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-ink-800 hover:underline">
                  Open Live Org System <ExternalLink className="size-3.5" aria-hidden />
                </a>
              )}
            </Card>
          )
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Central connection" subtitle={r.configured ? `Project ${r.host}` : 'No VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY found'}>
          {!r.configured && <p className="mb-3 rounded-lg bg-[#FBF0D2] px-3 py-2 text-[13px] text-[#7A5600]">Add both variables to <code>.env.local</code> and restart <code>npm run dev</code>. Each organization can still use its own project or the sample data.</p>}
          {r.error && <p className="mb-3 rounded-lg bg-[#FBE4E2] px-3 py-2 text-[13px] text-[#A32B2B]">{r.error}</p>}
          <ul className="divide-y divide-mist-100">
            {TABLES.map((t) => {
              const info = r.tables[t]
              return (
                <li key={t} className="flex items-center gap-3 py-2 text-[13px]">
                  {info?.error ? <CircleAlert className="size-4 text-[#A32B2B]" aria-hidden /> : <CheckCircle2 className={`size-4 ${info ? 'text-[#12683F]' : 'text-ink-300'}`} aria-hidden />}
                  <code className="text-ink-800">{t}</code>
                  <span className="ml-auto tabular-nums text-ink-500">{info ? (info.error ? 'Not readable' : `${int(info.rows)} rows`) : 'Not checked'}</span>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-ink-500">Checked {dateLabel(r.checkedAt.slice(0, 10))}. Each organization reads its own Supabase project first (VITE_{'{ORG}'}_SUPABASE_URL), then this central database, then sample data. Only operational tables are read — no customer records.</p>
        </Card>
        <Card title="Set up Supabase">
          <ol className="list-decimal space-y-2.5 pl-5 text-[13px] text-ink-700">
            <li>Open the Supabase SQL Editor and run <code>supabase/schema.sql</code>.</li>
            <li>Run <code>supabase/seed.sql</code> to load the demo catalog, inventory, sales, restock and order data — or load your own records.</li>
            <li>Confirm <code>.env.local</code> has your project URL and anon key, then restart <code>npm run dev</code>.</li>
            <li>Select <strong>Reload from Supabase</strong>. Each organization shows “Live” once its tables have data.</li>
          </ol>
          <p className="mt-3 text-xs text-ink-500">Every record carries an <code>org_id</code>, and composite foreign keys keep each organization’s products, stock and orders from mixing.</p>
        </Card>
      </div>
    </>
  )
}
