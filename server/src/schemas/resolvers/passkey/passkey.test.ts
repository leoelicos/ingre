import { ApolloServer } from '@apollo/server'
import { typeDefs } from '../../typeDefs'
import { resolvers } from '../../resolvers'
import { createDataSources } from '../../../datasources'
import { useTestDb } from '../../../test-utils/pg'
import { insertUser } from '../../../test-utils/users'
import type { MyContext } from '../../types'
import {
  challengeOf,
  passkeysEnabled,
  rememberRegistrationChallenge,
  rpConfig,
  simpleWebAuthnVerifier,
  takeRegistrationChallenge,
  type PasskeyVerifier
} from '../../../passkeys/passkeys'

import { db } from '../../../postgres/db'

/*
 * B.14: WebAuthn passkey register + login, behind PASSKEYS=on. The WebAuthn
 * verification (@simplewebauthn/server) is mocked; email/password login stays.
 */

useTestDb()

const ADA = 'a1a1a1a1a1a1a1a1a1a1a1a1'

const verifier = () =>
  ({
    registrationOptions: jest.fn(async () => ({
      challenge: 'reg-challenge',
      options: { challenge: 'reg-challenge' }
    })),
    verifyRegistration: jest.fn(async () => ({
      credentialId: 'cred-1',
      publicKey: 'cHVibGljLWtleQ',
      counter: 0,
      transports: ['internal']
    })),
    authenticationOptions: jest.fn(async () => ({
      challenge: 'login-challenge',
      options: { challenge: 'login-challenge' }
    })),
    verifyAuthentication: jest.fn(async () => ({ newCounter: 1 }))
  }) as unknown as jest.Mocked<PasskeyVerifier>

const server = new ApolloServer<MyContext>({
  typeDefs,
  resolvers: resolvers as never
})

const run = async (
  query: string,
  variables: Record<string, unknown> = {},
  userId?: string,
  mock?: PasskeyVerifier
) => {
  const result = await server.executeOperation(
    { query, variables },
    {
      contextValue: {
        dataSources: createDataSources(),
        ...(userId
          ? {
              user: {
                _id: userId,
                firstName: 'Ada',
                lastName: 'Lovelace',
                email: 'ada@example.com',
                pro: false,
                savedRecipes: []
              }
            }
          : {}),
        ...(mock ? { passkeyVerifier: mock } : {})
      } as unknown as MyContext
    }
  )
  if (result.body.kind !== 'single') throw new Error('incremental')
  return result.body.singleResult
}

const REG_OPTIONS = 'mutation { passkeyRegistrationOptions }'
const REGISTER = 'mutation ($r: String!) { passkeyRegister(response: $r) }'
const cred = (id: string, challenge = 'login-challenge') =>
  JSON.stringify({
    id,
    response: {
      clientDataJSON: Buffer.from(JSON.stringify({ challenge })).toString(
        'base64url'
      )
    }
  })

const LOGIN_OPTIONS = 'mutation { passkeyLoginOptions }'
const LOGIN =
  'mutation ($r: String!) { passkeyLogin(response: $r) { token user { _id email } } }'

describe('B.14 passkeys', () => {
  const saved = { ...process.env }
  beforeEach(async () => {
    process.env['PASSKEYS'] = 'on'
    process.env['JWT_SECRET'] = 'test-secret'
    await insertUser({ publicId: ADA, email: 'ada@example.com' })
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it('registers a passkey for the signed-in user, then signs in with it', async () => {
    const mock = verifier()
    const options = await run(REG_OPTIONS, {}, ADA, mock)
    expect(options.errors).toBeUndefined()
    expect(
      JSON.parse(options.data?.['passkeyRegistrationOptions'] as string)
    ).toEqual({
      challenge: 'reg-challenge'
    })
    expect(mock.registrationOptions).toHaveBeenCalledWith(
      expect.objectContaining({ userId: ADA, email: 'ada@example.com' })
    )

    const registered = await run(
      REGISTER,
      { r: JSON.stringify({ id: 'cred-1' }) },
      ADA,
      mock
    )
    expect(registered.errors).toBeUndefined()
    expect(registered.data?.['passkeyRegister']).toBe(true)
    expect(mock.verifyRegistration).toHaveBeenCalledWith(
      { id: 'cred-1' },
      'reg-challenge'
    )

    const loginOptions = await run(LOGIN_OPTIONS, {}, undefined, mock)
    expect(
      JSON.parse(loginOptions.data?.['passkeyLoginOptions'] as string)
    ).toEqual({
      challenge: 'login-challenge'
    })
    const login = await run(LOGIN, { r: cred('cred-1') }, undefined, mock)
    expect(login.errors).toBeUndefined()
    const auth = login.data?.['passkeyLogin'] as {
      token: string
      user: { _id: string }
    }
    expect(auth.token.length).toBeGreaterThan(10)
    expect(auth.user._id).toBe(ADA)
    expect(mock.verifyAuthentication).toHaveBeenCalledWith(
      JSON.parse(cred('cred-1')),
      'login-challenge',
      expect.objectContaining({ credentialId: 'cred-1', counter: 0 })
    )
  })

  it('uses a login challenge only once', async () => {
    const mock = verifier()
    await run(REG_OPTIONS, {}, ADA, mock)
    await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA, mock)
    await run(LOGIN_OPTIONS, {}, undefined, mock)
    expect(
      (await run(LOGIN, { r: cred('cred-1') }, undefined, mock)).errors
    ).toBeUndefined()
    const again = await run(LOGIN, { r: cred('cred-1') }, undefined, mock)
    expect(again.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
  })

  it('refuses a login with an unknown passkey', async () => {
    const mock = verifier()
    await run(LOGIN_OPTIONS, {}, undefined, mock)
    const login = await run(LOGIN, { r: cred('nope') }, undefined, mock)
    expect(login.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
  })

  it('refuses a registration whose verification fails', async () => {
    const mock = verifier()
    mock.verifyRegistration.mockRejectedValue(new Error('bad signature'))
    await run(REG_OPTIONS, {}, ADA, mock)
    const registered = await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA, mock)
    expect(registered.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
  })

  it('refuses a login whose verification fails, and a response that is not JSON', async () => {
    const mock = verifier()
    await run(REG_OPTIONS, {}, ADA, mock)
    await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA, mock)
    mock.verifyAuthentication.mockRejectedValue(new Error('bad signature'))
    await run(LOGIN_OPTIONS, {}, undefined, mock)
    const login = await run(LOGIN, { r: cred('cred-1') }, undefined, mock)
    expect(login.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
    await run(LOGIN_OPTIONS, {}, undefined, mock)
    const bad = await run(LOGIN, { r: 'not json' }, undefined, mock)
    expect(bad.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
    const badReg = await run(REGISTER, { r: 'not json' }, ADA, mock)
    expect(badReg.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
  })

  it('requires sign-in to register, and a started registration', async () => {
    const mock = verifier()
    expect(
      (await run(REG_OPTIONS, {}, undefined, mock)).errors?.[0]?.extensions?.[
        'code'
      ]
    ).toBe('UNAUTHENTICATED')
    expect(
      (await run(REGISTER, { r: '{}' }, undefined, mock)).errors?.[0]
        ?.extensions?.['code']
    ).toBe('UNAUTHENTICATED')
    const early = await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA, mock)
    expect(early.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
  })

  it('is off unless PASSKEYS=on', async () => {
    delete process.env['PASSKEYS']
    const mock = verifier()
    for (const [q, u] of [
      [REG_OPTIONS, ADA],
      [REGISTER, ADA],
      [LOGIN_OPTIONS, undefined],
      [LOGIN, undefined]
    ] as const) {
      const result = await run(q, { r: '{}' }, u, mock)
      expect(result.errors?.[0]?.message).toMatch(/PASSKEYS/)
    }
  })
})

describe('B.14 real WebAuthn verifier (@simplewebauthn/server)', () => {
  it('makes registration options for the user', async () => {
    const { challenge, options } =
      await simpleWebAuthnVerifier.registrationOptions({
        userId: ADA,
        email: 'ada@example.com'
      })
    expect(challenge.length).toBeGreaterThan(10)
    expect(options).toMatchObject({ rp: { id: 'localhost', name: 'ingré' } })
  })

  it('makes login options', async () => {
    const { challenge, options } =
      await simpleWebAuthnVerifier.authenticationOptions()
    expect((options as { challenge: string }).challenge).toBe(challenge)
    expect((options as { rpId: string }).rpId).toBe('localhost')
  })

  it('rejects a registration response that is not a real passkey', async () => {
    await expect(
      simpleWebAuthnVerifier.verifyRegistration({ id: 'x' }, 'c')
    ).rejects.toThrow()
  })

  it('rejects a login response that is not a real passkey', async () => {
    await expect(
      simpleWebAuthnVerifier.verifyAuthentication({ id: 'x' }, 'c', {
        credentialId: 'x',
        userId: ADA,
        publicKey: 'AAAA',
        counter: 0,
        transports: []
      })
    ).rejects.toThrow()
  })

  it('reads the site settings from the environment', () => {
    expect(rpConfig({})).toEqual({
      rpID: 'localhost',
      origin: 'http://localhost:5173',
      rpName: 'ingré'
    })
    expect(
      rpConfig({
        PASSKEY_RP_ID: 'ingre.example',
        PASSKEY_ORIGIN: 'https://ingre.example'
      })
    ).toMatchObject({ rpID: 'ingre.example', origin: 'https://ingre.example' })
    expect(passkeysEnabled({})).toBe(false)
  })

  it('reads the challenge from clientDataJSON, or null when it is missing or broken', () => {
    expect(challengeOf(JSON.parse(cred('a')))).toBe('login-challenge')
    expect(challengeOf({})).toBeNull()
    expect(challengeOf(null)).toBeNull()
    expect(
      challengeOf({
        response: { clientDataJSON: Buffer.from('nope').toString('base64url') }
      })
    ).toBeNull()
    expect(
      challengeOf({
        response: {
          clientDataJSON: Buffer.from('{"challenge":1}').toString('base64url')
        }
      })
    ).toBeNull()
  })

  it('forgets an expired registration challenge', () => {
    rememberRegistrationChallenge('u', 'c')
    const now = jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.now() + 6 * 60 * 1000)
    expect(takeRegistrationChallenge('u')).toBeNull()
    now.mockRestore()
    expect(takeRegistrationChallenge('missing')).toBeNull()
  })
})

describe('B.14 resolvers without a mocked verifier', () => {
  const saved = { ...process.env }
  beforeEach(async () => {
    process.env['PASSKEYS'] = 'on'
    await insertUser({ publicId: ADA, email: 'ada@example.com' })
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it('uses the real verifier to make options, and refuses a fake registration', async () => {
    const options = await run(REG_OPTIONS, {}, ADA)
    expect(options.errors).toBeUndefined()
    const registered = await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA)
    expect(registered.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
  })

  it('refuses when the passkey owner no longer exists', async () => {
    const mock = verifier()
    await run(REG_OPTIONS, {}, ADA, mock)
    await run(REGISTER, { r: '{"id":"cred-1"}' }, ADA, mock)
    await db().query('delete from users where public_id = $1', [ADA])
    await run(LOGIN_OPTIONS, {}, undefined, mock)
    const login = await run(LOGIN, { r: cred('cred-1') }, undefined, mock)
    expect(login.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
  })
})
