import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isGuestUid } from '../data/guest'
import { setCrashUser } from '../lib/crashReporting'
import { resetStoreUser } from '../services/purchases'
import { repository } from '../services/repository'
import type { AuthState, AuthUser, SignUpInput, UserProfile } from '../types/models'
import { AuthContext, type AuthContextValue } from './authContext'
import { forget as forgetBiometricSignIn } from '../lib/biometricSignIn'
import type { SignInProvider } from '../lib/signInProviders'

/**
 * Combines the Firebase Auth identity with the live `users/{uid}` account document:
 * - signed in + active document → 'signed-in' (role from the document)
 * - signed in + missing/disabled document → 'no-access' (rules block all data anyway)
 * Because the document is subscribed live, disabling a user by an admin locks them out at once.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  // `undefined` until Firebase has restored (or ruled out) a persisted session.
  const [authUser, setAuthUser] = useState<AuthUser | null | undefined>(undefined)
  const [account, setAccount] = useState<{ uid: string; profile: UserProfile | null } | null>(null)
  const recordedLogins = useRef(new Set<string>())
  // During sign-up the login exists a moment before its account document: show "loading" rather
  // than flashing the no-access screen — and until the sign-up is done (see `state`).
  const [signingUp, setSigningUp] = useState(false)

  useEffect(() => repository.onAuthChange(setAuthUser), [])

  const uid = authUser?.uid
  useEffect(() => setCrashUser(uid ?? null), [uid])
  useEffect(() => {
    if (!uid) return
    return repository.subscribeProfile(
      uid,
      (profile) => setAccount({ uid, profile }),
      (error) => {
        console.error('[GymFlow] reading account document failed', error)
        setAccount({ uid, profile: null })
      },
    )
  }, [uid])

  const state = useMemo<AuthState>(() => {
    if (authUser === undefined) return { status: 'loading' }
    if (authUser === null) return { status: 'signed-out' }
    // The account document of this uid hasn't arrived yet (e.g. right after signing in).
    if (account?.uid !== authUser.uid) return { status: 'loading' }
    const { profile } = account
    // Signing up (with a password, or Google/Apple the first time): "loading" until it is done —
    // account written on the server and a guest's data moved in — not only until the account
    // document shows. Firestore shows its own write at once, before the server has it; the app's
    // listeners started then and the rules, which want the account on the server, refused them for
    // good: the moved training only showed after a reload (found 13.12.2026, emulator test).
    if (signingUp) return { status: 'loading' }
    if (!profile) return { status: 'no-access', user: authUser, reason: 'missing-profile' }
    if (profile.status !== 'active') return { status: 'no-access', user: authUser, reason: 'disabled' }
    const isGuest = isGuestUid(authUser.uid)
    return { status: 'signed-in', user: authUser, profile, isAdmin: !isGuest && profile.role === 'admin', isGuest }
  }, [authUser, account, signingUp])

  // "Zuletzt aktiv" for the admin list: once per app start and account.
  useEffect(() => {
    if (state.status !== 'signed-in' || recordedLogins.current.has(state.user.uid)) return
    recordedLogins.current.add(state.user.uid)
    repository.recordLogin(state.user.uid).catch((error) => console.error('[GymFlow] recording login failed', error))
  }, [state])

  const signIn = useCallback((login: string, password: string) => repository.signIn(login, password), [])
  const signOut = useCallback(async () => {
    // The next account on this device must not inherit the store identity (and its Premium).
    void resetStoreUser()
    await repository.signOut()
  }, [])
  const sendPasswordReset = useCallback((login: string) => repository.sendPasswordReset(login), [])
  const signUp = useCallback(async (input: SignUpInput) => {
    setSigningUp(true)
    try {
      await repository.signUp(input)
    } finally {
      setSigningUp(false)
    }
  }, [])
  // The first Google/Apple sign-in, like a sign-up, has a login a moment before its account
  // document: "loading", not the no-access screen.
  const signInWithProvider = useCallback(async (provider: SignInProvider) => {
    setSigningUp(true)
    try {
      await repository.signInWithProvider(provider)
    } finally {
      setSigningUp(false)
    }
  }, [])
  const sendVerificationEmail = useCallback(() => repository.sendVerificationEmail(), [])
  const refreshVerification = useCallback(async () => {
    const user = await repository.reloadAuthUser()
    if (user) setAuthUser(user)
    return user?.emailVerified ?? false
  }, [])
  const deleteOwnAccount = useCallback(async (userId: string, password?: string) => {
    await repository.deleteOwnAccount(userId, password)
    // The Keychain outlives the app's storage: Face ID must not offer a deleted account.
    void forgetBiometricSignIn()
    void resetStoreUser()
  }, [])
  const startGuest = useCallback(() => repository.startGuest(), [])
  const resetGuest = useCallback(() => repository.resetGuest(), [])

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      signIn,
      signOut,
      sendPasswordReset,
      signUp,
      signInWithProvider,
      currentProvider: repository.currentProvider,
      sendVerificationEmail,
      refreshVerification,
      deleteOwnAccount,
      startGuest,
      resetGuest,
    }),
    [state, signIn, signOut, sendPasswordReset, signUp, signInWithProvider, sendVerificationEmail, refreshVerification, deleteOwnAccount, startGuest, resetGuest],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
