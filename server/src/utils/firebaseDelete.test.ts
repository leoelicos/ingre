import { firebaseUserDeleter, type UserDeleter } from './firebaseDelete'

/* D.17: Firebase Auth user deletion is off until Firebase Admin is configured. */

const account = {
  project_id: 'ingre-test',
  client_email: 'firebase-adminsdk@ingre-test.iam.gserviceaccount.com',
  private_key: 'placeholder-not-a-real-key'
}

const fake = (deleteUser: UserDeleter['deleteUser']): UserDeleter => ({
  deleteUser
})

describe('firebaseUserDeleter (D.17)', () => {
  it('is null when Firebase is not configured', () => {
    expect(firebaseUserDeleter({})).toBeNull()
    expect(
      firebaseUserDeleter({ FIREBASE_AUTH_EMULATOR_HOST: 'localhost:9099' })
    ).toBeNull()
  })

  it('deletes with the service account when one is set', async () => {
    const deleteUser = jest.fn(async () => undefined)
    const connect = jest.fn(() => fake(deleteUser))
    const del = firebaseUserDeleter(
      { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) },
      connect
    )
    await del?.('uid-1')
    expect(connect).toHaveBeenCalledWith({
      projectId: 'ingre-test',
      clientEmail: account.client_email,
      privateKey: account.private_key
    })
    expect(deleteUser).toHaveBeenCalledWith('uid-1')
  })

  it('uses the Auth Emulator when its host and project are set', async () => {
    const deleteUser = jest.fn(async () => undefined)
    const connectEmulator = jest.fn(() => fake(deleteUser))
    const del = firebaseUserDeleter(
      {
        FIREBASE_AUTH_EMULATOR_HOST: 'localhost:9099',
        FIREBASE_PROJECT_ID: 'ingre-test'
      },
      jest.fn(),
      connectEmulator
    )
    await del?.('uid-2')
    expect(connectEmulator).toHaveBeenCalledWith('ingre-test')
    expect(deleteUser).toHaveBeenCalledWith('uid-2')
  })

  it('treats a user already gone from Firebase as deleted, and passes other errors on', async () => {
    const gone = firebaseUserDeleter(
      { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) },
      () =>
        fake(() =>
          Promise.reject(
            Object.assign(new Error('gone'), { code: 'auth/user-not-found' })
          )
        )
    )
    await expect(gone?.('uid-3')).resolves.toBeUndefined()

    const broken = firebaseUserDeleter(
      { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) },
      () => fake(() => Promise.reject(new Error('network')))
    )
    await expect(broken?.('uid-4')).rejects.toThrow('network')

    const odd = firebaseUserDeleter(
      { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(account) },
      () => fake(() => Promise.reject(null))
    )
    await expect(odd?.('uid-5')).rejects.toBeNull()
  })

  it('builds the real firebase-admin Auth (the stand-in in tests) by default', () => {
    expect(
      firebaseUserDeleter({
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(account)
      })
    ).not.toBeNull()
    expect(
      firebaseUserDeleter({
        FIREBASE_AUTH_EMULATOR_HOST: 'localhost:9099',
        FIREBASE_PROJECT_ID: 'ingre-test'
      })
    ).not.toBeNull()
  })
})
