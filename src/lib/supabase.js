import { createClient } from '@supabase/supabase-js'
import { ORG_IDS } from './constants'

const env = import.meta.env

const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const hostOf = (url) => (url ? url.replace(/^https?:\/\//, '').replace(/\/+$/, '') : null)
const makeClient = (url, anonKey) => (url && anonKey ? createClient(url, anonKey, { auth: { persistSession: false } }) : null)

const readOrgEnv = (orgId) => {
  const prefix = `VITE_${orgId.toUpperCase()}_`
  return {
    url: clean(env[`${prefix}SUPABASE_URL`]),
    anonKey: clean(env[`${prefix}SUPABASE_ANON_KEY`]),
    appUrl: clean(env[`${prefix}APP_URL`]),
  }
}

const centralUrl = clean(env.VITE_SUPABASE_URL)
const centralKey = clean(env.VITE_SUPABASE_ANON_KEY)

export const isSupabaseConfigured = Boolean(centralUrl && centralKey)
export const supabaseHost = hostOf(centralUrl)

// null when env vars are missing — the data service then serves sample data.
export const supabase = makeClient(centralUrl, centralKey)

/**
 * One connection record per organization. `client` is null when that
 * organization's URL and anon key are not set yet, so callers can safely
 * fall back without a crash.
 */
export const orgDatabase = Object.fromEntries(ORG_IDS.map((orgId) => {
  const org = readOrgEnv(orgId)
  const configured = Boolean(org.url && org.anonKey)
  return [orgId, {
    id: orgId,
    url: org.url,
    configured,
    host: hostOf(org.url),
    client: makeClient(org.url, org.anonKey),
    appUrl: org.appUrl,
    appConfigured: Boolean(org.appUrl),
  }]
}))

export const beverageSupabase = orgDatabase.beverage.client
export const accessoriesSupabase = orgDatabase.accessories.client
export const clothingSupabase = orgDatabase.clothing.client

export const orgSupabase = (orgId) => orgDatabase[orgId]?.client ?? null
export const orgAppUrl = (orgId) => orgDatabase[orgId]?.appUrl ?? null
export const isOrgConfigured = (orgId) => Boolean(orgDatabase[orgId]?.configured)
