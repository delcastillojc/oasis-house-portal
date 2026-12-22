import { supabase, isSupabaseConfigured, supabaseHost } from '../lib/supabase'
import { generateSampleRaw, SAMPLE_AS_OF } from '../data/sampleData'
import { ORG_IDS } from '../lib/constants'
import { ORG_ADAPTERS, TABLES } from './orgAdapters'

// Re-exported for the Data source view.
export { TABLES }

async function fetchAll(table) {
  const pageSize = 1000
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase.from(table).select('*').range(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < pageSize) break
  }
  return rows
}

/**
 * Loads the dataset through one adapter per organization.
 *
 * Each adapter reads that organization's own Supabase project first, then the
 * central Super Admin database (filtered by org_id), then the sample dataset.
 * An organization is never mixed with another, and only the allow-listed
 * operational tables are read — customer records are never fetched.
 */
export async function loadDataset() {
  const sample = generateSampleRaw()
  const report = {
    configured: isSupabaseConfigured, host: supabaseHost, checkedAt: new Date().toISOString(),
    tables: {}, orgs: {}, error: null,
  }
  let central = null

  if (supabase) {
    const settled = await Promise.allSettled(TABLES.map(fetchAll))
    central = {}
    settled.forEach((res, i) => {
      const table = TABLES[i]
      if (res.status === 'fulfilled') {
        central[table] = res.value
        report.tables[table] = { rows: res.value.length, error: null }
      } else {
        central[table] = []
        const message = res.reason?.message || String(res.reason)
        report.tables[table] = { rows: 0, error: message }
        report.error ??= `Could not read “${table}”: ${message}`
      }
    })
  }

  // allSettled: one slow or failing organization never blocks the other two.
  const settled = await Promise.allSettled(ORG_IDS.map(async (orgId) => {
    const adapter = ORG_ADAPTERS[orgId]
    try {
      return [orgId, await adapter.load({ central, sample })]
    } catch (err) {
      // A bad organization connection must never break the portal.
      const message = err?.message ?? err
      try {
        const fallback = await adapter.load({ central: null, sample })
        return [orgId, { ...fallback, reason: `Could not read this organization: ${message}`, errors: {} }]
      } catch {
        return [orgId, { source: 'sample', live: false, tables: {}, reason: `Could not read this organization: ${message}`, counts: {}, errors: {} }]
      }
    }
  }))
  const results = settled.map((res, i) => (res.status === 'fulfilled'
    ? res.value
    : [ORG_IDS[i], { source: 'sample', live: false, tables: {}, reason: `Could not read this organization: ${res.reason?.message ?? res.reason}`, counts: {}, errors: {} }]))

  const raw = Object.fromEntries(TABLES.map((t) => [t, []]))
  for (const [orgId, result] of results) {
    report.orgs[orgId] = {
      source: result.source,
      live: Boolean(result.live),
      reason: result.reason,
      host: result.host ?? null,
      configured: Boolean(result.configured),
      appUrl: result.appUrl ?? null,
      counts: result.counts ?? {},
      errors: result.errors ?? {},
    }
    for (const table of TABLES) raw[table].push(...(result.tables?.[table] ?? []))
  }

  const anyLive = results.some(([, result]) => result.live)
  const asOf = anyLive ? new Date().toISOString().slice(0, 10) : SAMPLE_AS_OF
  return { raw, asOf, report }
}
