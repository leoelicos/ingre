/*
 * D.17: deletes a Firebase Auth user when an ingré account is deleted. Uses the same Firebase
 * Admin setup as ID token checks (utils/firebase.ts): off (null) until Firebase is configured.
 */
import { getApps, initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { serviceAccountOf, type ServiceAccount } from './firebase'
export type DeleteFirebaseUser = (uid: string) => Promise<void>

type Env = Readonly<Record<string, string | undefined>>

/** The part of firebase-admin's Auth that deletes a user (a seam for tests). */
export interface UserDeleter {
  deleteUser(uid: string): Promise<void>
}

const str = (value: string | undefined): string | null =>
  value !== undefined && value !== '' ? value : null

const adminDeleter = (account: ServiceAccount): UserDeleter =>
  getAuth(
    getApps()[0] ??
      initializeApp({ credential: cert(account), projectId: account.projectId })
  )

const emulatorDeleter = (projectId: string): UserDeleter =>
  getAuth(getApps()[0] ?? initializeApp({ projectId }))

/** Deletes Firebase users; null when Firebase Admin isn't configured. */
export const firebaseUserDeleter = (
  env: Env = process.env,
  connect: (account: ServiceAccount) => UserDeleter = adminDeleter,
  connectEmulator: (projectId: string) => UserDeleter = emulatorDeleter
): DeleteFirebaseUser | null => {
  const emulatorHost = str(env['FIREBASE_AUTH_EMULATOR_HOST'])
  const projectId = str(env['FIREBASE_PROJECT_ID'])
  let auth: UserDeleter
  if (emulatorHost && projectId) auth = connectEmulator(projectId)
  else {
    const account = serviceAccountOf(env['FIREBASE_SERVICE_ACCOUNT_JSON'])
    if (!account) return null
    auth = connect(account)
  }
  return async (uid) => {
    try {
      await auth.deleteUser(uid)
    } catch (error) {
      // Already gone in Firebase: nothing left to delete.
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: unknown }).code === 'auth/user-not-found'
      )
        return
      throw error
    }
  }
}
