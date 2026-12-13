import { isEmailLogin, normalizeUsername } from '../lib/usernames'
import {
  DEFAULT_DUMBBELL_KG,
  DEFAULT_WEEKLY_GOAL_DAYS,
  type AuthUser,
  type BodyWeightEntry,
  type UserProfile,
  type WorkoutLog,
  type WorkoutTemplate,
} from '../types/models'
import type { GuestData, GymflowRepository } from './repository'

/**
 * Demo mode used when no Firebase config is present. Mirrors the Firestore documents in
 * localStorage so the UI behaves identically. Passwords are not checked; the first login
 * becomes the demo admin, later logins must use an e-mail or username that exists (created by the
 * admin or through sign-up).
 */
const keysFor = (prefix: string) =>
  ({
    logs: `${prefix}:workout_logs`,
    users: `${prefix}:users`,
    session: `${prefix}:session`,
    templates: `${prefix}:templates`,
    bodyWeights: `${prefix}:body_weights`,
  }) as const

/** The demo store plus what the guest mode needs on top (see services/repository.ts). */
export interface LocalRepository extends GymflowRepository {
  /** Signs in as this account, creating its document on the first start; keeps existing data. */
  startSession(profile: UserProfile): void
  /** Deletes every record of this store, the session included. */
  clear(): void
  /** Everything stored for this user, e.g. to carry a guest's training into a new account. */
  exportUserData(userId: string): GuestData
}

/** Per-user records stored as `{ "<userId>/<id>": value }`, like the logs. */
type UserScoped<T> = Record<string, T>
const ownedBy = (userId: string, key: string) => key.startsWith(`${userId}/`)

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: keep working in memory for this session.
  }
}

/** A fresh account document: active, no Premium, no progress yet. */
function newProfile(
  id: string,
  email: string,
  username: string | null,
  displayName: string,
  role: UserProfile['role'],
  createdBy: string | null,
  now: number,
): UserProfile {
  return {
    id,
    email,
    username,
    displayName,
    role,
    status: 'active',
    premium: false,
    weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
    dumbbellKg: DEFAULT_DUMBBELL_KG,
    createdAt: now,
    createdBy,
    updatedAt: now,
    lastLoginAt: null,
    onboardingCompletedAt: null,
    gamification: null,
  }
}

/** Demo-mode error with a Firebase-style code, so the UI's error mapping works unchanged. */
const demoError = (code: string) => Object.assign(new Error(code), { code })

/**
 * @param prefix namespace of the localStorage keys: `gymflow` for the demo mode, a separate
 * one for the guest mode, so neither can see or delete the other's data.
 */
export function createLocalRepository(prefix = 'gymflow'): LocalRepository {
  const KEYS = keysFor(prefix)

  /** Stored accounts; demo accounts from before the dumbbell setting get the default. */
  const readUsers = () =>
    Object.fromEntries(
      Object.entries(read<Record<string, UserProfile>>(KEYS.users, {})).map(([id, user]) => [
        id,
        { ...user, dumbbellKg: user.dumbbellKg ?? DEFAULT_DUMBBELL_KG, premium: user.premium === true },
      ]),
    )

  /** Finds an account by e-mail or username (demo data from before usernames has none). */
  const findUser = (login: string) => {
    const value = login.trim().toLowerCase()
    return Object.values(readUsers()).find((user) => (isEmailLogin(value) ? user.email === value : user.username === value))
  }

  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  const listen = (listener: () => void) => {
    listeners.add(listener)
    listener()
    return () => void listeners.delete(listener)
  }
  // Keep multiple tabs in sync.
  window.addEventListener('storage', (event) => {
    if (event.key && Object.values<string>(KEYS).includes(event.key)) notify()
  })

  /** The account and everything it owns. */
  const removeUser = (userId: string) => {
    const users = readUsers()
    delete users[userId]
    write(KEYS.users, users)
    for (const storageKey of [KEYS.logs, KEYS.templates, KEYS.bodyWeights]) {
      const records = read<UserScoped<unknown>>(storageKey, {})
      for (const key of Object.keys(records)) if (ownedBy(userId, key)) delete records[key]
      write(storageKey, records)
    }
  }

  const saveUser = (user: UserProfile) => {
    write(KEYS.users, { ...readUsers(), [user.id]: user })
    notify()
  }

  return {
    mode: 'local',

    startSession(profile) {
      if (!readUsers()[profile.id]) write(KEYS.users, { ...readUsers(), [profile.id]: profile })
      write(KEYS.session, { uid: profile.id, email: profile.email || null, emailVerified: true } satisfies AuthUser)
      notify()
    },

    clear() {
      for (const key of Object.values(KEYS)) write(key, null)
      notify()
    },

    onAuthChange(onChange) {
      return listen(() => onChange(read<AuthUser | null>(KEYS.session, null)))
    },

    async signIn(login) {
      const normalized = login.trim().toLowerCase()
      let user = findUser(normalized)
      if (!user && Object.keys(readUsers()).length === 0) {
        const now = Date.now()
        const email = isEmailLogin(normalized) ? normalized : `${normalized}@demo.local`
        const username = isEmailLogin(normalized) ? null : normalized
        user = newProfile(`demo-${crypto.randomUUID()}`, email, username, email.split('@')[0], 'admin', null, now)
        saveUser(user)
      }
      if (!user) throw demoError('auth/invalid-credential')
      write(KEYS.session, { uid: user.id, email: user.email, emailVerified: true } satisfies AuthUser)
      notify()
    },

    exportUserData(userId) {
      const owned = <T>(storageKey: string) =>
        Object.entries(read<UserScoped<T>>(storageKey, {}))
          .filter(([key]) => ownedBy(userId, key))
          .map(([, value]) => value)
      return {
        logs: owned<WorkoutLog>(KEYS.logs),
        templates: owned<WorkoutTemplate>(KEYS.templates).map(({ name, exercises }) => ({ name, exercises })),
        bodyWeights: owned<BodyWeightEntry>(KEYS.bodyWeights),
      }
    },

    // The demo store has no Google or Apple; the login screen offers them only with Firebase.
    async signInWithProvider() {
      throw Object.assign(new Error('auth/operation-not-allowed'), { code: 'auth/operation-not-allowed' })
    },

    currentProvider: () => null,

    async signUp(input) {
      const email = input.email.trim().toLowerCase()
      const username = normalizeUsername(input.username)
      if (findUser(email)) throw demoError('auth/email-already-in-use')
      if (findUser(username)) throw demoError('username-taken')
      const now = Date.now()
      const id = `demo-${crypto.randomUUID()}`
      saveUser(newProfile(id, email, username, input.displayName.trim(), 'user', id, now))
      write(KEYS.session, { uid: id, email, emailVerified: false } satisfies AuthUser)
      notify()
      return id
    },

    async sendVerificationEmail() {},

    async reloadAuthUser() {
      const session = read<AuthUser | null>(KEYS.session, null)
      if (!session) return null
      // The demo has no mail: "checking again" counts as having clicked the link.
      const verified = { ...session, emailVerified: true }
      write(KEYS.session, verified)
      notify()
      return verified
    },

    async deleteOwnAccount(userId) {
      removeUser(userId)
      write(KEYS.session, null)
      notify()
    },

    async importGuestData(userId, data) {
      const logs = read<Record<string, WorkoutLog>>(KEYS.logs, {})
      for (const log of data.logs) logs[`${userId}/${log.id}`] = { ...log, userId }
      write(KEYS.logs, logs)
      const templates = read<UserScoped<WorkoutTemplate>>(KEYS.templates, {})
      for (const template of data.templates) {
        const id = crypto.randomUUID()
        templates[`${userId}/${id}`] = { id, ...template, createdAt: Date.now() }
      }
      write(KEYS.templates, templates)
      const weights = read<UserScoped<BodyWeightEntry>>(KEYS.bodyWeights, {})
      for (const entry of data.bodyWeights) weights[`${userId}/${entry.date}`] = entry
      write(KEYS.bodyWeights, weights)
      notify()
    },

    async signOut() {
      write(KEYS.session, null)
      notify()
    },

    async sendPasswordReset() {},

    subscribeProfile(userId, onChange) {
      return listen(() => onChange(readUsers()[userId] ?? null))
    },

    async saveProfile(userId, changes) {
      const user = readUsers()[userId]
      if (user) saveUser({ ...user, ...changes, updatedAt: Date.now() })
    },

    async recordLogin(userId) {
      const user = readUsers()[userId]
      if (user) saveUser({ ...user, lastLoginAt: Date.now() })
    },

    async completeOnboarding(userId) {
      const user = readUsers()[userId]
      if (user && !user.onboardingCompletedAt) saveUser({ ...user, onboardingCompletedAt: Date.now() })
    },

    async saveGamification(userId, state) {
      const user = readUsers()[userId]
      if (user) saveUser({ ...user, gamification: state })
    },

    subscribeUsers(onChange) {
      return listen(() => onChange(Object.values(readUsers()).sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'))))
    },

    async createUser(input, adminId) {
      const email = input.email.trim().toLowerCase()
      const username = normalizeUsername(input.username)
      if (findUser(email)) throw demoError('auth/email-already-in-use')
      if (findUser(username)) throw demoError('username-taken')
      const now = Date.now()
      const user = newProfile(`demo-${crypto.randomUUID()}`, email, username, input.displayName.trim(), input.role, adminId, now)
      saveUser(user)
      return user
    },

    async updateUser(userId, changes) {
      const user = readUsers()[userId]
      if (user) saveUser({ ...user, ...changes, updatedAt: Date.now() })
    },

    async setUsername(user, username) {
      const next = normalizeUsername(username)
      if (next === user.username) return
      if (findUser(next)) throw demoError('username-taken')
      const stored = readUsers()[user.id]
      if (stored) saveUser({ ...stored, username: next, updatedAt: Date.now() })
    },

    async deleteUser(userId) {
      removeUser(userId)
      notify()
    },

    subscribeLogs(userId, onChange) {
      return listen(() => {
        const logs = Object.values(read<Record<string, WorkoutLog>>(KEYS.logs, {})).filter((log) => log.userId === userId)
        onChange(logs)
      })
    },

    async saveLog(log) {
      const logs = read<Record<string, WorkoutLog>>(KEYS.logs, {})
      const key = `${log.userId}/${log.id}`
      if (log.entries.length === 0) delete logs[key]
      else logs[key] = log
      write(KEYS.logs, logs)
      notify()
    },

    subscribeTemplates(userId, onChange) {
      return listen(() => {
        const templates = Object.entries(read<UserScoped<WorkoutTemplate>>(KEYS.templates, {}))
          .filter(([key]) => ownedBy(userId, key))
          .map(([, template]) => template)
        onChange(templates.sort((a, b) => b.createdAt - a.createdAt))
      })
    },

    async saveTemplate(userId, template) {
      const id = crypto.randomUUID()
      const templates = read<UserScoped<WorkoutTemplate>>(KEYS.templates, {})
      templates[`${userId}/${id}`] = { id, name: template.name, exercises: template.exercises, createdAt: Date.now() }
      write(KEYS.templates, templates)
      notify()
    },

    async deleteTemplate(userId, templateId) {
      const templates = read<UserScoped<WorkoutTemplate>>(KEYS.templates, {})
      delete templates[`${userId}/${templateId}`]
      write(KEYS.templates, templates)
      notify()
    },

    subscribeBodyWeights(userId, onChange) {
      return listen(() => {
        const entries = Object.entries(read<UserScoped<BodyWeightEntry>>(KEYS.bodyWeights, {}))
          .filter(([key]) => ownedBy(userId, key))
          .map(([, entry]) => entry)
        onChange(entries.sort((a, b) => a.date.localeCompare(b.date)))
      })
    },

    async saveBodyWeight(userId, date, weightKg) {
      const entries = read<UserScoped<BodyWeightEntry>>(KEYS.bodyWeights, {})
      entries[`${userId}/${date}`] = { date, weightKg, updatedAt: Date.now() }
      write(KEYS.bodyWeights, entries)
      notify()
    },

    async deleteBodyWeight(userId, date) {
      const entries = read<UserScoped<BodyWeightEntry>>(KEYS.bodyWeights, {})
      delete entries[`${userId}/${date}`]
      write(KEYS.bodyWeights, entries)
      notify()
    },
  }
}
