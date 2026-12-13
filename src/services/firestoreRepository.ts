import { deleteApp, initializeApp } from 'firebase/app'
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser as deleteLogin,
  getAdditionalUserInfo,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { Timestamp, collection, doc, serverTimestamp, type DocumentData, type DocumentSnapshot } from 'firebase/firestore'
// Reads and writes through the meter, which counts them in billed documents (lib/meteredFirestore.ts).
import { addDoc, deleteDoc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch } from '../lib/meteredFirestore'
import { getFirebase } from '../lib/firebase'
import { isEmailLogin, isValidUsername, normalizeUsername, suggestUsername } from '../lib/usernames'
import { providerOf, reauthenticateWith, signInWith } from '../lib/signInProviders'
import {
  DEFAULT_DUMBBELL_KG,
  DEFAULT_WEEKLY_GOAL_DAYS,
  RANK_IDS,
  type BodyWeightEntry,
  type GamificationState,
  type RankId,
  type UserProfile,
  type WorkoutTemplate,
} from '../types/models'
import { firestoreLogSource } from './firestoreLogSource'
import { localCursorStore, startLogSync, type LogSync } from './logSync'
import type { GymflowRepository } from './repository'

export const COLLECTIONS = {
  users: 'users',
  workoutLogs: 'workout_logs',
  templates: 'templates',
  bodyWeights: 'body_weights',
  usernames: 'usernames',
} as const

/** Per-user subcollections, all removed when an account is deleted (by an admin or its owner). */
const USER_SUBCOLLECTIONS = [COLLECTIONS.workoutLogs, COLLECTIONS.templates, COLLECTIONS.bodyWeights] as const

const logError = (context: string) => (error: Error) => console.error(`[GymFlow] ${context}`, error)

/** Error with a Firebase-style code, so `authErrorMessage` maps it like any other. */
const codeError = (code: string) => Object.assign(new Error(code), { code })

const toAuthUser = (user: User) => ({ uid: user.uid, email: user.email, emailVerified: user.emailVerified })

/** Batches are limited to 500 writes; this leaves room for the account and username deletes. */
const BATCH_SIZE = 450

const toMillis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : Date.now())
const toMillisOrNull = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : null)

/** Reads a document with pending server timestamps estimated locally instead of `null`. */
function readDoc<T>(snapshot: DocumentSnapshot<DocumentData>): T {
  const data = snapshot.data({ serverTimestamps: 'estimate' }) ?? {}
  return { ...data, id: snapshot.id, createdAt: toMillis(data.createdAt), updatedAt: toMillis(data.updatedAt) } as T
}

/** `null` until the client synced the gamification fields once (see `GamificationState`). */
function readGamification(data: DocumentData): GamificationState | null {
  if (typeof data.totalXP !== 'number') return null
  return {
    currentXP: data.currentXP ?? 0,
    totalXP: data.totalXP,
    level: data.level ?? 1,
    rank: RANK_IDS.includes(data.rank) ? (data.rank as RankId) : 'iron',
    unlockedAchievements: data.unlockedAchievements ?? {},
  }
}

function readProfile(snapshot: DocumentSnapshot<DocumentData>): UserProfile {
  const data = snapshot.data({ serverTimestamps: 'estimate' }) ?? {}
  return {
    id: snapshot.id,
    email: data.email ?? '',
    username: typeof data.username === 'string' ? data.username : null,
    displayName: data.displayName ?? '',
    role: data.role === 'admin' ? 'admin' : 'user',
    status: data.status === 'active' ? 'active' : 'disabled',
    premium: data.premium === true,
    weeklyGoalDays: data.weeklyGoalDays ?? DEFAULT_WEEKLY_GOAL_DAYS,
    dumbbellKg: typeof data.dumbbellKg === 'number' ? data.dumbbellKg : DEFAULT_DUMBBELL_KG,
    createdAt: toMillis(data.createdAt),
    createdBy: data.createdBy ?? null,
    updatedAt: toMillis(data.updatedAt),
    lastLoginAt: toMillisOrNull(data.lastLoginAt),
    onboardingCompletedAt: toMillisOrNull(data.onboardingCompletedAt),
    gamification: readGamification(data),
  }
}

export function createFirestoreRepository(): GymflowRepository {
  const { app, db, auth } = getFirebase()
  const userDoc = (userId: string) => doc(db, COLLECTIONS.users, userId)
  const logsCollection = (userId: string) => collection(db, COLLECTIONS.users, userId, COLLECTIONS.workoutLogs)
  const templatesCollection = (userId: string) => collection(db, COLLECTIONS.users, userId, COLLECTIONS.templates)
  const bodyWeightsCollection = (userId: string) => collection(db, COLLECTIONS.users, userId, COLLECTIONS.bodyWeights)
  const usernameDoc = (username: string) => doc(db, COLLECTIONS.usernames, username)

  /** The running log syncs per user, so `saveLog` can show a write before the server has it. */
  const syncs = new Map<string, Set<LogSync>>()

  /** The Firestore side of services/logSync.ts. */
  const logSource = (userId: string) => firestoreLogSource(db, logsCollection(userId))

  const usernameTaken = async (username: string) => (await getDoc(usernameDoc(username))).exists()

  /**
   * The login e-mail for an e-mail or username, `null` for unknown usernames. Runs before sign-in,
   * which is why the rules allow single, unauthenticated reads of `usernames/{username}`.
   */
  async function resolveLoginEmail(login: string): Promise<string | null> {
    const value = login.trim()
    if (isEmailLogin(value)) return value
    const username = normalizeUsername(value)
    if (!isValidUsername(username)) return null
    const mapping = await getDoc(usernameDoc(username))
    return mapping.exists() ? (mapping.data().email as string) : null
  }

  /**
   * A free username for a first Google/Apple sign-in, from the name as the sign-up form suggests
   * it; taken or too short, it gets a few digits. Checked against the mappings — the batch that
   * claims it still fails cleanly if someone takes it in between.
   */
  async function freeUsername(displayName: string): Promise<string> {
    const base = suggestUsername(displayName).slice(0, 15)
    const stem = isValidUsername(base) ? base : 'athlet'
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = attempt === 0 && isValidUsername(stem) ? stem : `${stem}${Math.floor(100 + Math.random() * 9900)}`
      if (!(await usernameTaken(candidate))) return candidate
    }
    throw codeError('username-taken')
  }

  return {
    mode: 'firebase',

    onAuthChange(onChange) {
      return onAuthStateChanged(auth, (user) => onChange(user ? toAuthUser(user) : null))
    },

    async signUp(input) {
      const email = input.email.trim().toLowerCase()
      const username = normalizeUsername(input.username)
      const displayName = input.displayName.trim()
      // Checked before the login exists, so a taken name never leaves a login behind. A race is
      // still caught by the rules (the mapping can't be overwritten) and rolled back below.
      if (await usernameTaken(username)) throw codeError('username-taken')
      const credential = await createUserWithEmailAndPassword(auth, email, input.password)
      const uid = credential.user.uid
      try {
        const batch = writeBatch(db)
        batch.set(userDoc(uid), {
          email,
          username,
          displayName,
          role: 'user',
          status: 'active',
          weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
          createdAt: serverTimestamp(),
          createdBy: uid,
          updatedAt: serverTimestamp(),
          lastLoginAt: null,
        })
        batch.set(usernameDoc(username), { uid, email })
        await batch.commit()
      } catch (error) {
        // No login without an account: the new user may delete their own fresh login.
        await deleteLogin(credential.user).catch(logError('rollback of new login'))
        throw error
      }
      // Soft verification: the account works at once, the profile reminds until the link is clicked.
      sendEmailVerification(credential.user).catch(logError('verification mail'))
      return uid
    },

    async signInWithProvider(provider) {
      const credential = await signInWith(auth, provider)
      const login = credential.user
      const isNew = getAdditionalUserInfo(credential)?.isNewUser ?? false
      if ((await getDoc(userDoc(login.uid))).exists()) return { uid: login.uid, isNew: false }
      // First sign-in: the account document and a username, in one batch, as the rules want them
      // (the same document signUp writes). Until it lands, AuthProvider shows "loading", not
      // "no access". The e-mail is the login's own — the rules compare it with the token's.
      try {
        if (!login.email) throw codeError('auth/missing-email')
        const displayName = (login.displayName ?? '').trim() || login.email.split('@')[0]
        const username = await freeUsername(displayName)
        const batch = writeBatch(db)
        batch.set(userDoc(login.uid), {
          email: login.email,
          username,
          displayName,
          role: 'user',
          status: 'active',
          weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
          createdAt: serverTimestamp(),
          createdBy: login.uid,
          updatedAt: serverTimestamp(),
          lastLoginAt: null,
        })
        batch.set(usernameDoc(username), { uid: login.uid, email: login.email })
        await batch.commit()
      } catch (error) {
        // No login without an account: a login this sign-in created goes again, an older one
        // (its document deleted by an admin) is only signed out.
        if (isNew) await deleteLogin(login).catch(logError('rollback of new login'))
        else await signOut(auth).catch(logError('sign-out after a failed setup'))
        throw error
      }
      return { uid: login.uid, isNew: true }
    },

    currentProvider: () => providerOf(auth.currentUser),

    async sendVerificationEmail() {
      if (!auth.currentUser) throw codeError('auth/no-current-user')
      await sendEmailVerification(auth.currentUser)
    },

    async reloadAuthUser() {
      if (!auth.currentUser) return null
      await reload(auth.currentUser)
      return toAuthUser(auth.currentUser)
    },

    async deleteOwnAccount(userId, password) {
      const login = auth.currentUser
      if (!login || login.uid !== userId) throw codeError('auth/no-current-user')
      // Firebase deletes a login only after a recent sign-in; asking first also means nothing is
      // deleted when the password is wrong. A Google/Apple account signs in with its provider again.
      const provider = providerOf(login)
      if (provider) await reauthenticateWith(login, provider)
      else if (login.email && password) await reauthenticateWithCredential(login, EmailAuthProvider.credential(login.email, password))
      else throw codeError('auth/missing-password')
      // Data first: once the account document is gone, the rules allow nothing anymore.
      for (const name of USER_SUBCOLLECTIONS) {
        const docs = (await getDocs(collection(db, COLLECTIONS.users, userId, name))).docs
        for (let index = 0; index < docs.length; index += BATCH_SIZE) {
          const batch = writeBatch(db)
          docs.slice(index, index + BATCH_SIZE).forEach((document) => batch.delete(document.ref))
          await batch.commit()
        }
      }
      const username = (await getDoc(userDoc(userId))).data()?.username
      const batch = writeBatch(db)
      if (typeof username === 'string') batch.delete(usernameDoc(username))
      batch.delete(userDoc(userId))
      await batch.commit()
      await deleteLogin(login)
    },

    async importGuestData(userId, data) {
      const writes: ((batch: ReturnType<typeof writeBatch>) => void)[] = [
        ...data.logs.map((log) => (batch: ReturnType<typeof writeBatch>) => {
          const { id, ...fields } = log
          batch.set(doc(logsCollection(userId), id), {
            ...fields,
            userId,
            createdAt: Timestamp.fromMillis(log.createdAt),
            updatedAt: serverTimestamp(),
          })
        }),
        ...data.templates.map((template) => (batch: ReturnType<typeof writeBatch>) => {
          batch.set(doc(templatesCollection(userId)), { name: template.name, exercises: template.exercises, createdAt: serverTimestamp() })
        }),
        ...data.bodyWeights.map((entry) => (batch: ReturnType<typeof writeBatch>) => {
          batch.set(doc(bodyWeightsCollection(userId), entry.date), { date: entry.date, weightKg: entry.weightKg, updatedAt: serverTimestamp() })
        }),
      ]
      for (let index = 0; index < writes.length; index += BATCH_SIZE) {
        const batch = writeBatch(db)
        writes.slice(index, index + BATCH_SIZE).forEach((write) => write(batch))
        await batch.commit()
      }
    },

    async signIn(login, password) {
      const email = await resolveLoginEmail(login)
      if (!email) throw codeError('auth/invalid-credential')
      await signInWithEmailAndPassword(auth, email, password)
    },

    async signOut() {
      await signOut(auth)
    },

    async sendPasswordReset(login) {
      const email = await resolveLoginEmail(login)
      if (!email) throw codeError('auth/user-not-found')
      await sendPasswordResetEmail(auth, email)
    },

    subscribeProfile(userId, onChange, onError) {
      return onSnapshot(userDoc(userId), (snap) => onChange(snap.exists() ? readProfile(snap) : null), onError)
    },

    async saveProfile(userId, changes) {
      await updateDoc(userDoc(userId), { ...changes, updatedAt: serverTimestamp() })
    },

    async recordLogin(userId) {
      await updateDoc(userDoc(userId), { lastLoginAt: serverTimestamp() })
    },

    async completeOnboarding(userId) {
      await updateDoc(userDoc(userId), { onboardingCompletedAt: serverTimestamp() })
    },

    async saveGamification(userId, state) {
      // Flat fields; `updatedAt` stays untouched, it tracks changes to the account itself.
      await updateDoc(userDoc(userId), { ...state })
    },

    subscribeUsers(onChange, onError) {
      return onSnapshot(
        collection(db, COLLECTIONS.users),
        (snap) => onChange(snap.docs.map(readProfile).sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'))),
        onError,
      )
    },

    async createUser(input, adminId) {
      // A throwaway app instance with in-memory auth: creating a login there doesn't replace the
      // admin's own session (createUserWithEmailAndPassword always signs the new user in).
      const provisioning = initializeApp(app.options, `user-provisioning-${Date.now()}`)
      const email = input.email.trim().toLowerCase()
      const username = normalizeUsername(input.username)
      const displayName = input.displayName.trim()
      try {
        // Checked before the login exists, so a taken name never leaves a login behind. A race with
        // another admin is still caught by the rules (the mapping can't be overwritten) + rollback.
        if (await usernameTaken(username)) throw codeError('username-taken')
        const provisioningAuth = initializeAuth(provisioning, { persistence: inMemoryPersistence })
        const credential = await createUserWithEmailAndPassword(provisioningAuth, email, input.password)
        const uid = credential.user.uid
        try {
          const batch = writeBatch(db)
          batch.set(userDoc(uid), {
            email,
            username,
            displayName,
            role: input.role,
            status: 'active',
            weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
            createdAt: serverTimestamp(),
            createdBy: adminId,
            updatedAt: serverTimestamp(),
            lastLoginAt: null,
          })
          batch.set(usernameDoc(username), { uid, email })
          await batch.commit()
        } catch (error) {
          // Roll back: the new user is still signed in on the throwaway instance and may delete
          // their own login, so no orphaned login without account document is left behind.
          await credential.user.delete().catch(logError('rollback of new login'))
          throw error
        }
        await signOut(provisioningAuth)
        const now = Date.now()
        return {
          id: uid,
          email,
          username,
          displayName,
          role: input.role,
          status: 'active',
          premium: false,
          weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
          dumbbellKg: DEFAULT_DUMBBELL_KG,
          createdAt: now,
          createdBy: adminId,
          updatedAt: now,
          lastLoginAt: null,
          onboardingCompletedAt: null,
          gamification: null,
        }
      } finally {
        await deleteApp(provisioning)
      }
    },

    async updateUser(userId, changes) {
      await updateDoc(userDoc(userId), { ...changes, updatedAt: serverTimestamp() })
    },

    async setUsername(user, username) {
      const next = normalizeUsername(username)
      if (next === user.username) return
      if (await usernameTaken(next)) throw codeError('username-taken')
      // One batch, so account and mapping never disagree (the rules check both sides).
      const batch = writeBatch(db)
      if (user.username) batch.delete(usernameDoc(user.username))
      batch.set(usernameDoc(next), { uid: user.id, email: user.email })
      batch.update(userDoc(user.id), { username: next, updatedAt: serverTimestamp() })
      await batch.commit()
    },

    async deleteUser(userId) {
      // Batches are limited to 500 writes, so each subcollection is deleted in chunks.
      for (const name of USER_SUBCOLLECTIONS) {
        const docs = (await getDocs(collection(db, COLLECTIONS.users, userId, name))).docs
        for (let index = 0; index < docs.length; index += BATCH_SIZE) {
          const batch = writeBatch(db)
          docs.slice(index, index + BATCH_SIZE).forEach((document) => batch.delete(document.ref))
          await batch.commit()
        }
      }
      const username = (await getDoc(userDoc(userId))).data()?.username
      const batch = writeBatch(db)
      if (typeof username === 'string') batch.delete(usernameDoc(username))
      batch.delete(userDoc(userId))
      await batch.commit()
    },

    subscribeLogs(userId, onChange) {
      // One sync per screen that asks; the hooks share one (hooks/useData.ts), so in practice
      // there is one per signed-in user. See services/logSync.ts.
      const sync = startLogSync(logSource(userId), localCursorStore(userId), onChange)
      const own = syncs.get(userId) ?? new Set<LogSync>()
      own.add(sync)
      syncs.set(userId, own)
      return () => {
        sync.stop()
        own.delete(sync)
      }
    },

    async saveLog(log) {
      const ref = doc(logsCollection(log.userId), log.id)
      let write: Promise<void>
      if (log.entries.length === 0) {
        write = deleteDoc(ref)
      } else {
        const { id: _id, ...data } = log
        write = setDoc(ref, {
          ...data,
          createdAt: Timestamp.fromMillis(log.createdAt),
          updatedAt: serverTimestamp(),
        })
      }
      // Shown at once, offline too — see `track` in services/logSync.ts.
      for (const sync of syncs.get(log.userId) ?? []) sync.track(log, write)
      await write
    },

    subscribeTemplates(userId, onChange) {
      return onSnapshot(
        templatesCollection(userId),
        (snap) => onChange(snap.docs.map((d) => readDoc<WorkoutTemplate>(d)).sort((a, b) => b.createdAt - a.createdAt)),
        logError('templates'),
      )
    },

    async saveTemplate(userId, template) {
      await addDoc(templatesCollection(userId), { name: template.name, exercises: template.exercises, createdAt: serverTimestamp() })
    },

    async deleteTemplate(userId, templateId) {
      await deleteDoc(doc(templatesCollection(userId), templateId))
    },

    subscribeBodyWeights(userId, onChange) {
      return onSnapshot(
        bodyWeightsCollection(userId),
        (snap) =>
          onChange(
            snap.docs
              .map((d) => {
                const data = d.data({ serverTimestamps: 'estimate' })
                return { date: d.id, weightKg: data.weightKg, updatedAt: toMillis(data.updatedAt) } satisfies BodyWeightEntry
              })
              .sort((a, b) => a.date.localeCompare(b.date)),
          ),
        logError('body weights'),
      )
    },

    async saveBodyWeight(userId, date, weightKg) {
      await setDoc(doc(bodyWeightsCollection(userId), date), { date, weightKg, updatedAt: serverTimestamp() })
    },

    async deleteBodyWeight(userId, date) {
      await deleteDoc(doc(bodyWeightsCollection(userId), date))
    },
  }
}
