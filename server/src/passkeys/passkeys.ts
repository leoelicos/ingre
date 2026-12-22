/**
 * B.14: WebAuthn passkeys (register + login), behind PASSKEYS=on.
 *
 * Verification uses @simplewebauthn/server (free, open source). Registered passkeys are
 * stored in Postgres (migration 0008_passkeys.sql). Login challenges are kept in Postgres
 * for 5 minutes and used once. Registration challenges are kept in memory, keyed by user.
 * Email/password login and Firebase sign-in are unchanged and stay the fallback.
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON
} from '@simplewebauthn/server'
import { db } from '../postgres/db'

export const passkeysEnabled = (
  env: NodeJS.ProcessEnv = process.env
): boolean => env['PASSKEYS'] === 'on'

/** Relying party: the site the passkey belongs to. Defaults suit local development. */
export const rpConfig = (env: NodeJS.ProcessEnv = process.env) => ({
  rpID: env['PASSKEY_RP_ID'] ?? 'localhost',
  origin: env['PASSKEY_ORIGIN'] ?? 'http://localhost:5173',
  rpName: 'ingré'
})

export interface StoredPasskey {
  credentialId: string
  userId: string
  publicKey: string
  counter: number
  transports: string[]
}

export interface NewPasskey {
  credentialId: string
  publicKey: string
  counter: number
  transports: string[]
}

export interface PasskeyVerifier {
  registrationOptions(user: {
    userId: string
    email: string
  }): Promise<{ challenge: string; options: unknown }>
  verifyRegistration(
    response: unknown,
    expectedChallenge: string
  ): Promise<NewPasskey>
  authenticationOptions(): Promise<{ challenge: string; options: unknown }>
  verifyAuthentication(
    response: unknown,
    expectedChallenge: string,
    credential: StoredPasskey
  ): Promise<{ newCounter: number }>
}

const toBase64Url = (bytes: Uint8Array): string =>
  Buffer.from(bytes).toString('base64url')

/** The real verifier, backed by @simplewebauthn/server. */
export const simpleWebAuthnVerifier: PasskeyVerifier = {
  async registrationOptions({ userId, email }) {
    const { rpID, rpName } = rpConfig()
    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: email,
      userID: new TextEncoder().encode(userId),
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred'
      }
    })
    return { challenge: options.challenge, options }
  },
  async verifyRegistration(response, expectedChallenge) {
    const { rpID, origin } = rpConfig()
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response: response as RegistrationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false
    })
    if (!verified || !registrationInfo)
      throw new Error('Passkey registration not verified')
    const { credential } = registrationInfo
    return {
      credentialId: credential.id,
      publicKey: toBase64Url(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports ?? []
    }
  },
  async authenticationOptions() {
    const options = await generateAuthenticationOptions({
      rpID: rpConfig().rpID,
      userVerification: 'preferred'
    })
    return { challenge: options.challenge, options }
  },
  async verifyAuthentication(response, expectedChallenge, stored) {
    const { rpID, origin } = rpConfig()
    const { verified, authenticationInfo } = await verifyAuthenticationResponse(
      {
        response: response as AuthenticationResponseJSON,
        expectedChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: false,
        credential: {
          id: stored.credentialId,
          publicKey: new Uint8Array(Buffer.from(stored.publicKey, 'base64url')),
          counter: stored.counter,
          transports: stored.transports as never
        }
      }
    )
    if (!verified) throw new Error('Passkey login not verified')
    return { newCounter: authenticationInfo.newCounter }
  }
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000

interface Challenge {
  challenge: string
  expires: number
}

const MAX_REGISTRATION_CHALLENGES = 10_000
const registrationChallenges = new Map<string, Challenge>()

export const rememberRegistrationChallenge = (
  userId: string,
  challenge: string
) => {
  const now = Date.now()
  for (const [id, entry] of registrationChallenges) {
    if (entry.expires <= now) registrationChallenges.delete(id)
  }
  while (registrationChallenges.size >= MAX_REGISTRATION_CHALLENGES) {
    const oldest = registrationChallenges.keys().next().value
    if (oldest === undefined) break
    registrationChallenges.delete(oldest)
  }
  return registrationChallenges.set(userId, {
    challenge,
    expires: now + CHALLENGE_TTL_MS
  })
}

export const takeRegistrationChallenge = (userId: string): string | null => {
  const found = registrationChallenges.get(userId)
  registrationChallenges.delete(userId)
  return found && found.expires > Date.now() ? found.challenge : null
}

export const rememberLoginChallenge = async (
  challenge: string
): Promise<void> => {
  await db().query('delete from passkey_challenges where expires_at <= now()')
  await db().query(
    'insert into passkey_challenges (challenge, expires_at) values ($1, $2)',
    [challenge, new Date(Date.now() + CHALLENGE_TTL_MS)]
  )
}

/** True if this login challenge was issued, is unexpired, and was not used before. */
export const takeLoginChallenge = async (
  challenge: string
): Promise<boolean> => {
  const rows = await db().query(
    'delete from passkey_challenges where challenge = $1 and expires_at > now() returning challenge',
    [challenge]
  )
  return rows.length === 1
}

/** Reads the challenge the browser signed, from clientDataJSON. */
export const challengeOf = (response: unknown): string | null => {
  const clientData = (response as { response?: { clientDataJSON?: unknown } })
    ?.response?.clientDataJSON
  if (typeof clientData !== 'string') return null
  try {
    const parsed = JSON.parse(
      Buffer.from(clientData, 'base64url').toString('utf8')
    ) as {
      challenge?: unknown
    }
    return typeof parsed.challenge === 'string' ? parsed.challenge : null
  } catch {
    return null
  }
}

export const savePasskey = async (
  userId: string,
  key: NewPasskey
): Promise<void> => {
  await db().query(
    'insert into passkeys (credential_id, user_public_id, public_key, counter, transports) values ($1, $2, $3, $4, $5)',
    [
      key.credentialId,
      userId,
      key.publicKey,
      key.counter,
      key.transports.join(',')
    ]
  )
}

export const findPasskey = async (
  credentialId: string
): Promise<StoredPasskey | null> => {
  const [row] = await db().query(
    'select credential_id, user_public_id, public_key, counter, transports from passkeys where credential_id = $1',
    [credentialId]
  )
  if (!row) return null
  const transports = String(row['transports'])
  return {
    credentialId: String(row['credential_id']),
    userId: String(row['user_public_id']),
    publicKey: String(row['public_key']),
    counter: Number(row['counter']),
    transports: transports === '' ? [] : transports.split(',')
  }
}

export const updatePasskeyCounter = async (
  credentialId: string,
  counter: number
): Promise<void> => {
  await db().query(
    'update passkeys set counter = $2 where credential_id = $1',
    [credentialId, counter]
  )
}
