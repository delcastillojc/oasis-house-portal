import { isSupabaseConfigured, supabase } from './supabase'

const SESSION_KEY = 'oasis.superadmin.session'

const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const enabled = (value) => clean(value)?.toLowerCase() === 'true'
const env = import.meta.env

/** Built-in demo owner login. It is used only when VITE_ENABLE_DEMO_LOGIN=true. */
export const DEMO_ADMIN = { email: 'owner@oasishouse.ph', password: 'oasis-owner' }

const fallbackEmail = clean(env.VITE_ADMIN_EMAIL)
const fallbackPassword = clean(env.VITE_ADMIN_PASSWORD)

/**
 * supabase — Supabase Auth signs the owner in (normal setup).
 * demo     — offline fallback, enabled with VITE_ENABLE_DEMO_LOGIN=true.
 * owner    — explicit fallback credentials, only without Supabase.
 * none     — nothing configured yet.
 */
export const authMode = isSupabaseConfigured
  ? 'supabase'
  : enabled(env.VITE_ENABLE_DEMO_LOGIN)
    ? 'demo'
    : fallbackEmail && fallbackPassword
      ? 'owner'
      : 'none'

/** Demo credentials for the login dialog, or null when demo login is not active. */
export const demoCredentials = authMode === 'demo' ? DEMO_ADMIN : null

function isValidSession(value) {
  return Boolean(value && typeof value === 'object' && typeof value.email === 'string' && value.email.includes('@'))
}

export function readSession() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? 'null')
    return isValidSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeSession(session) {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // Storage can be blocked (private mode). The session then lasts for this tab only.
  }
  return session
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY)
  } catch {
    // Nothing stored, nothing to remove.
  }
}

function sessionFromUser(user, mode) {
  const meta = user?.user_metadata ?? {}
  const name = clean(meta.full_name) ?? clean(meta.name) ?? 'Super Administrator'
  return { email: user.email, name, mode, signedInAt: new Date().toISOString() }
}

function friendlyError(err) {
  const message = String(err?.message ?? err ?? '')
  if (/invalid login credentials|invalid credentials|wrong password|invalid_grant/i.test(message)) {
    return 'That email and password do not match a Super Admin account. Check the details and try again.'
  }
  if (/email not confirmed/i.test(message)) return 'This account has not confirmed its email yet. Open the Supabase confirmation email first.'
  if (/invalid api key|invalid apikey|no api key|apikey/i.test(message)) {
    return 'The Supabase API key is not valid. Check VITE_SUPABASE_ANON_KEY in .env.local.'
  }
  if (/failed to fetch|network|timeout|fetch failed|load failed/i.test(message)) {
    return 'The login service could not be reached. Check your connection and try again.'
  }
  if (/rate limit|too many requests|429/i.test(message)) {
    return 'Too many sign-in attempts. Wait a minute and try again.'
  }
  if (/user not found/i.test(message)) return 'No Super Admin account uses that email address.'
  return message || 'Login failed. Please try again.'
}

/**
 * Sign in with Supabase Auth when it is configured. The demo and explicit
 * fallback logins work only when Supabase Auth is not configured, so a live
 * portal always checks the real account.
 */
export async function authenticate(email, password) {
  const inputEmail = clean(email)?.toLowerCase()
  if (!inputEmail || !password) throw new Error('Enter your email and password.')

  if (supabase) {
    let data = null
    let error = null
    try {
      const result = await supabase.auth.signInWithPassword({ email: inputEmail, password })
      data = result?.data ?? null
      error = result?.error ?? null
    } catch (err) {
      throw new Error(friendlyError(err))
    }
    if (!error && data?.user?.email) return writeSession(sessionFromUser(data.user, 'supabase'))
    throw new Error(friendlyError(error ?? 'Login failed. Please try again.'))
  }

  if (authMode === 'demo' && inputEmail === DEMO_ADMIN.email && password === DEMO_ADMIN.password) {
    return writeSession({ email: DEMO_ADMIN.email, name: 'Company Owner', mode: 'demo', signedInAt: new Date().toISOString() })
  }

  if (authMode === 'owner' && inputEmail === fallbackEmail.toLowerCase() && password === fallbackPassword) {
    return writeSession({ email: fallbackEmail.toLowerCase(), name: 'Company Owner', mode: 'owner', signedInAt: new Date().toISOString() })
  }

  if (authMode === 'none') {
    throw new Error('Super Admin login is not set up. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.')
  }
  throw new Error('That email and password do not match a Super Admin account.')
}

export async function endSupabaseSession() {
  if (!supabase) return
  try {
    await supabase.auth.signOut()
  } catch {
    // The local session already ended; a remote sign-out failure is not blocking.
  }
}
