import { useCallback, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import { authenticate, clearSession, endSupabaseSession, readSession } from '../lib/auth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession)

  const signIn = useCallback(async (email, password) => {
    const session = await authenticate(email, password)
    setUser(session)
    return session
  }, [])

  const signOut = useCallback(async () => {
    clearSession()
    setUser(null)
    await endSupabaseSession()
    // Leave the portal route so the public storefront opens at the top.
    if (window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    }
    window.scrollTo({ top: 0 })
  }, [])

  const value = useMemo(() => ({ user, isAuthenticated: Boolean(user), signIn, signOut }), [user, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
