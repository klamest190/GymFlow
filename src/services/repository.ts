import { createGuestProfile, GUEST_UID, isGuestUid } from '../data/guest'
import { isFirebaseConfigured } from '../lib/firebase'
import type {
  AuthUser,
  BodyWeightEntry,
  DateKey,
  GamificationState,
  NewUserInput,
  SignUpInput,
  UserProfile,
  UserUpdate,
  WorkoutLog,
  WorkoutTemplate,
} from '../types/models'
import { createFirestoreRepository } from './firestoreRepository'
import { createLocalRepository } from './localRepository'
import { noteFirestoreUsage, type UsageKind } from '../lib/usageGuard'
import type { SignInProvider } from '../lib/signInProviders'

export type Unsubscribe = () => void

/** What a guest logged on this device, carried into the account they create. */
export interface GuestData {
  logs: WorkoutLog[]
  templates: Pick<WorkoutTemplate, 'name' | 'exercises'>[]
  bodyWeights: BodyWeightEntry[]
}

/**
 * Storage abstraction so the UI never talks to Firebase directly. Only user data lives here;
 * the exercise catalog is static (`data/exercises.ts`).
 */
export interface GymflowRepository {
  mode: 'firebase' | 'local'

  // ─── Auth (username or e-mail + password; self sign-up with e-mail and password) ───
  /** Emits the signed-in identity, or `null` when signed out. */
  onAuthChange(onChange: (user: AuthUser | null) => void): Unsubscribe
  /**
   * `login` is an e-mail (contains @) or a username. Unknown usernames fail with
   * `auth/invalid-credential`, like a wrong password, so the UI can't tell them apart.
   */
  signIn(login: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** Sends Firebase's password reset mail (German template); `login` as in `signIn`. */
  sendPasswordReset(login: string): Promise<void>
  /**
   * Creates the login, the account document and the username mapping, and signs in. Fails with
   * `username-taken` before creating anything if the username is in use. Sends the verification
   * mail (soft: the app works without a click). Returns the new uid.
   */
  signUp(input: SignUpInput): Promise<string>
  /**
   * Signs in with Google or Apple (lib/signInProviders.ts). The first time, the account document
   * and a username suggested from the name are created together, as the rules want them. Firebase
   * builds only; the demo store has no providers. `isNew`: this sign-in made the account.
   */
  signInWithProvider(provider: SignInProvider): Promise<{ uid: string; isNew: boolean }>
  /** Google or Apple when the signed-in account has no password; `null` otherwise. */
  currentProvider(): SignInProvider | null
  /** Sends the verification mail again to the signed-in user. */
  sendVerificationEmail(): Promise<void>
  /** Re-reads the signed-in identity from the server, e.g. after the verification link was clicked. */
  reloadAuthUser(): Promise<AuthUser | null>
  /**
   * Deletes the signed-in user's own account for good: data, username, account document and the
   * login. Asks for the password again (Firebase requires a recent sign-in to delete a login) —
   * or, for a Google/Apple account, signs in with the provider again.
   */
  deleteOwnAccount(userId: string, password?: string): Promise<void>
  /** Writes a guest's data into the freshly created account, in batches. */
  importGuestData(userId: string, data: GuestData): Promise<void>

  // ─── users/{uid}: own account ───
  /** Emits `null` if the account document doesn't exist (not provisioned or deleted). */
  subscribeProfile(userId: string, onChange: (profile: UserProfile | null) => void, onError: (error: Error) => void): Unsubscribe
  saveProfile(userId: string, changes: Partial<Pick<UserProfile, 'weeklyGoalDays' | 'dumbbellKg'>>): Promise<void>
  recordLogin(userId: string): Promise<void>
  /** Marks the first-run tour as done for good (server timestamp). */
  completeOnboarding(userId: string): Promise<void>
  /** Mirrors the derived XP/level/rank/achievements into the account document. */
  saveGamification(userId: string, state: GamificationState): Promise<void>

  // ─── users: admin only (enforced by the security rules) ───
  subscribeUsers(onChange: (users: UserProfile[]) => void, onError: (error: Error) => void): Unsubscribe
  /**
   * Creates the login, the account document and the username mapping; the admin stays signed in.
   * Fails with `username-taken` before creating anything if the username is in use.
   */
  createUser(input: NewUserInput, adminId: string): Promise<UserProfile>
  updateUser(userId: string, changes: UserUpdate): Promise<void>
  /** Sets or renames the username (moves the mapping); fails with `username-taken`. */
  setUsername(user: UserProfile, username: string): Promise<void>
  /**
   * Deletes the account document, its username and all its data (logs, templates, body weights),
   * which removes every access.
   * The Auth login itself can only be deleted server-side (Firebase Console) on the free plan.
   */
  deleteUser(userId: string): Promise<void>

  // ─── users/{uid}/workout_logs ───
  /**
   * The user's whole training history, live. Screens filter it by date (hooks/useData.ts); with
   * Firestore only changes come from the server (services/logSync.ts).
   */
  subscribeLogs(userId: string, onChange: (logs: WorkoutLog[]) => void): Unsubscribe
  /** Writes the whole day document; an empty day deletes it so analytics only see real training days. */
  saveLog(log: WorkoutLog): Promise<void>

  // ─── users/{uid}/templates ───
  /** Own templates, newest first (built-ins come from data/templates.ts). */
  subscribeTemplates(userId: string, onChange: (templates: WorkoutTemplate[]) => void): Unsubscribe
  saveTemplate(userId: string, template: Pick<WorkoutTemplate, 'name' | 'exercises'>): Promise<void>
  deleteTemplate(userId: string, templateId: string): Promise<void>

  // ─── users/{uid}/body_weights ───
  /** All weigh-ins, oldest first. */
  subscribeBodyWeights(userId: string, onChange: (entries: BodyWeightEntry[]) => void): Unsubscribe
  /** One entry per day; saving the same day again overwrites it. */
  saveBodyWeight(userId: string, date: DateKey, weightKg: number): Promise<void>
  deleteBodyWeight(userId: string, date: DateKey): Promise<void>
}

const primary: GymflowRepository = isFirebaseConfigured ? createFirestoreRepository() : createLocalRepository()
/** The guest's data: its own localStorage namespace, never synced. */
const guest = createLocalRepository('gymflow-guest')
const forUser = (userId: string) => (isGuestUid(userId) ? guest : primary)

/**
 * The app's repository. Calls for the guest uid go to the guest's local store, everything else
 * to Firebase (or the demo store), so the screens need no guest branches for their data.
 */
type AppRepository = GymflowRepository & {
  /** Starts (or resumes) the guest session on this device; its earlier data is kept. */
  startGuest(): void
  /** Ends the guest session and deletes its data from this device. */
  resetGuest(): void
  /** Whether a guest logged anything on this device (it moves into an account created here). */
  hasGuestData(): boolean
}

/** Which repository calls the usage guard counts, by name: data reads and writes, not auth. */
function usageKind(method: string): UsageKind | null {
  if (method.startsWith('subscribe')) return 'read'
  if (/^(save|delete|record|complete|create|update|set)[A-Z]/.test(method)) return 'write'
  return null
}

/**
 * Counts every data call (lib/usageGuard.ts). At this level, not in the Firestore repository,
 * so the demo store behind the E2E tests is counted the same way. A no-op in production.
 */
function withUsageGuard(target: AppRepository): AppRepository {
  const guarded: Record<string, unknown> = { ...target }
  for (const [name, value] of Object.entries(target)) {
    const kind = usageKind(name)
    if (!kind || typeof value !== 'function') continue
    guarded[name] = (...args: unknown[]) => {
      noteFirestoreUsage(kind, name)
      return (value as (...a: unknown[]) => unknown).apply(target, args)
    }
  }
  return guarded as unknown as AppRepository
}

const unguarded: AppRepository = {
  mode: primary.mode,

  startGuest: () => guest.startSession(createGuestProfile()),
  resetGuest: () => guest.clear(),

  onAuthChange(onChange) {
    // A real session wins over a guest one. Wait for the primary store, which restores its
    // session asynchronously; the guest store answers at once.
    let account: AuthUser | null | undefined
    let guestUser: AuthUser | null = null
    // The local stores report on every write; pass on only a change of identity.
    let emitted: { uid: string | null } | null = null
    const emit = () => {
      if (account === undefined) return
      const user = account ?? guestUser
      if (emitted?.uid === (user?.uid ?? null)) return
      emitted = { uid: user?.uid ?? null }
      onChange(user)
    }
    const stopPrimary = primary.onAuthChange((user) => {
      account = user
      emit()
    })
    const stopGuest = guest.onAuthChange((user) => {
      guestUser = user
      emit()
    })
    return () => {
      stopPrimary()
      stopGuest()
    }
  },
  async signIn(login, password) {
    await primary.signIn(login, password)
    // Signed in for real: the guest session ends, its data stays for a later guest visit.
    await guest.signOut()
  },
  async signUp(input) {
    const uid = await primary.signUp(input)
    await guest.signOut()
    await moveGuestData(uid)
    return uid
  },
  async signInWithProvider(provider) {
    const result = await primary.signInWithProvider(provider)
    await guest.signOut()
    // A new account takes what was logged as a guest on this device, as with signUp; an existing
    // one is left as it is.
    if (result.isNew) await moveGuestData(result.uid)
    return result
  },
  currentProvider: () => primary.currentProvider(),
  hasGuestData() {
    const data = guest.exportUserData(GUEST_UID)
    return data.logs.length + data.templates.length + data.bodyWeights.length > 0
  },
  sendVerificationEmail: () => primary.sendVerificationEmail(),
  reloadAuthUser: () => primary.reloadAuthUser(),
  // A guest has no account to delete; the profile offers "reset guest" instead.
  deleteOwnAccount: (userId, password) => primary.deleteOwnAccount(userId, password),
  importGuestData: (userId, data) => primary.importGuestData(userId, data),
  async signOut() {
    await Promise.all([guest.signOut(), primary.signOut()])
  },
  sendPasswordReset: (login) => primary.sendPasswordReset(login),

  subscribeProfile: (userId, onChange, onError) => forUser(userId).subscribeProfile(userId, onChange, onError),
  saveProfile: (userId, changes) => forUser(userId).saveProfile(userId, changes),
  recordLogin: (userId) => forUser(userId).recordLogin(userId),
  completeOnboarding: (userId) => forUser(userId).completeOnboarding(userId),
  saveGamification: (userId, state) => forUser(userId).saveGamification(userId, state),

  // Admin only: a guest is never one.
  subscribeUsers: (onChange, onError) => primary.subscribeUsers(onChange, onError),
  createUser: (input, adminId) => primary.createUser(input, adminId),
  updateUser: (userId, changes) => primary.updateUser(userId, changes),
  setUsername: (user, username) => primary.setUsername(user, username),
  deleteUser: (userId) => primary.deleteUser(userId),

  subscribeLogs: (userId, onChange) => forUser(userId).subscribeLogs(userId, onChange),
  saveLog: (log) => forUser(log.userId).saveLog(log),
  subscribeTemplates: (userId, onChange) => forUser(userId).subscribeTemplates(userId, onChange),
  saveTemplate: (userId, template) => forUser(userId).saveTemplate(userId, template),
  deleteTemplate: (userId, templateId) => forUser(userId).deleteTemplate(userId, templateId),
  subscribeBodyWeights: (userId, onChange) => forUser(userId).subscribeBodyWeights(userId, onChange),
  saveBodyWeight: (userId, date, weightKg) => forUser(userId).saveBodyWeight(userId, date, weightKg),
  deleteBodyWeight: (userId, date) => forUser(userId).deleteBodyWeight(userId, date),
}

/**
 * What was logged as a guest on this device moves into a new account (the guest is usually signed
 * out already: the upgrade sheet leads to the sign-up through the login screen). The guest store is
 * emptied only once the data arrived, so a failed import loses nothing.
 */
async function moveGuestData(uid: string) {
  const data = guest.exportUserData(GUEST_UID)
  if (!data.logs.length && !data.templates.length && !data.bodyWeights.length) return
  try {
    await primary.importGuestData(uid, data)
    guest.clear()
  } catch (error) {
    console.error('[GymFlow] moving the guest data failed', error)
  }
}

export const repository: AppRepository = withUsageGuard(unguarded)
