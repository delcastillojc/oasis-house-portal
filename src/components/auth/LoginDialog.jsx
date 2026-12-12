import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, LockKeyhole, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import { demoCredentials } from '../../lib/auth'

export default function LoginDialog({ onClose }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const emailRef = useRef(null)

  // Mounted only while open, so the form starts clean on every visit.
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => emailRef.current?.focus(), 40)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
    }
  }, [onClose])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err?.message ?? 'Login failed. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-oasis-950/65 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="admin-login-title" className="relative w-full max-w-md overflow-hidden rounded-[1.75rem] border border-sand-300/60 bg-sand-50 shadow-[0_40px_90px_-40px_rgba(6,37,28,0.8)]">
        <div aria-hidden className="h-1.5 w-full bg-gradient-to-r from-oasis-700 via-gold-400 to-clay-500" />
        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-oasis-600">
                <ShieldCheck className="size-3.5" aria-hidden />
                Oasis House
              </p>
              <h2 id="admin-login-title" className="mt-1.5 font-serif text-[27px] leading-tight text-oasis-950">Super Admin Login</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-oasis-900/65">
                Sign in to open the portal. Customer records stay inside each store.
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close login" className="rounded-full p-1.5 text-oasis-800/60 transition-colors hover:bg-oasis-900/5 hover:text-oasis-900">
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-[13px] font-medium text-oasis-900">Email</span>
              <input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                required
                placeholder="you@oasishouse.ph"
                className="mt-1.5 h-11 w-full rounded-xl border border-sand-300 bg-white px-3.5 text-sm text-oasis-950 placeholder:text-oasis-900/30 focus:border-oasis-600 focus:outline-none focus:ring-2 focus:ring-oasis-500/25"
              />
            </label>

            <label className="block">
              <span className="text-[13px] font-medium text-oasis-900">Password</span>
              <span className="relative mt-1.5 block">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  placeholder="Your password"
                  className="h-11 w-full rounded-xl border border-sand-300 bg-white pl-3.5 pr-11 text-sm text-oasis-950 placeholder:text-oasis-900/30 focus:border-oasis-600 focus:outline-none focus:ring-2 focus:ring-oasis-500/25"
                />
                <button
                  type="button" onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-oasis-900/45 hover:text-oasis-800"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-clay-500/25 bg-clay-500/8 px-3.5 py-2.5 text-[13px] text-clay-600">{error}</p>
            )}

            <button
              type="submit" disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-oasis-900 text-sm font-semibold text-sand-50 transition-colors hover:bg-oasis-800 disabled:opacity-60"
            >
              <LockKeyhole className="size-4" aria-hidden />
              {busy ? 'Signing in…' : 'Sign in to portal'}
            </button>
          </form>

          {demoCredentials && (
            <div className="mt-5 rounded-xl border border-gold-400/35 bg-gold-400/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-oasis-900/75">
              <p className="font-semibold text-oasis-900">Demo owner login</p>
              <p className="mt-0.5 font-mono text-[12px]">{demoCredentials.email} · {demoCredentials.password}</p>
              <p className="mt-1 text-oasis-900/55">Offline test login only. It is on because VITE_ENABLE_DEMO_LOGIN=true. Remove that line to use the real Super Admin account.</p>
            </div>
          )}

          <button type="button" onClick={onClose} className="mt-4 w-full text-center text-[13px] text-oasis-900/55 underline-offset-4 hover:text-oasis-900 hover:underline">
            Back to the storefront
          </button>
        </div>
      </div>
    </div>
  )
}
