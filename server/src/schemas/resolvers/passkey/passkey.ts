/** B.14: passkey resolvers. Off unless PASSKEYS=on. */
import { GraphQLError } from 'graphql'
import { AuthenticationError } from '../../../errors'
import { requireUser } from '../../../utils/requireUser'
import { signToken } from '../../../utils/auth'
import {
  challengeOf,
  findPasskey,
  passkeysEnabled,
  rememberLoginChallenge,
  rememberRegistrationChallenge,
  savePasskey,
  simpleWebAuthnVerifier,
  takeLoginChallenge,
  takeRegistrationChallenge,
  updatePasskeyCounter,
  type PasskeyVerifier
} from '../../../passkeys/passkeys'
import type { MyContext } from '../../types'

type PasskeyContext = MyContext & { passkeyVerifier?: PasskeyVerifier }

const verifierOf = (context: PasskeyContext): PasskeyVerifier =>
  context.passkeyVerifier ?? simpleWebAuthnVerifier

const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

const checkEnabled = () => {
  if (!passkeysEnabled())
    throw new GraphQLError('Passkeys are off (set PASSKEYS=on)', {
      extensions: { code: 'PASSKEYS_OFF' }
    })
}

const parseResponse = (text: string): unknown => JSON.parse(text)

export const passkeyRegistrationOptions = async (
  _: unknown,
  __: unknown,
  context: PasskeyContext
): Promise<string> => {
  checkEnabled()
  const user = requireUser(context.user)
  const { challenge, options } = await verifierOf(context).registrationOptions({
    userId: user._id,
    email: user.email
  })
  rememberRegistrationChallenge(user._id, challenge)
  return JSON.stringify(options)
}

export const passkeyRegister = async (
  _: unknown,
  { response }: { response: string },
  context: PasskeyContext
): Promise<boolean> => {
  checkEnabled()
  const user = requireUser(context.user)
  const expected = takeRegistrationChallenge(user._id)
  if (expected === null) throw badInput('Start passkey registration first')
  try {
    const key = await verifierOf(context).verifyRegistration(
      parseResponse(response),
      expected
    )
    await savePasskey(user._id, key)
  } catch {
    throw badInput('Passkey registration could not be verified')
  }
  return true
}

export const passkeyLoginOptions = async (
  _: unknown,
  __: unknown,
  context: PasskeyContext
): Promise<string> => {
  checkEnabled()
  const { challenge, options } =
    await verifierOf(context).authenticationOptions()
  await rememberLoginChallenge(challenge)
  return JSON.stringify(options)
}

export const passkeyLogin = async (
  _: unknown,
  { response }: { response: string },
  context: PasskeyContext
) => {
  checkEnabled()
  const refused = () => new AuthenticationError('Passkey sign-in failed')
  let parsed: unknown
  try {
    parsed = parseResponse(response)
  } catch {
    throw refused()
  }
  const id = (parsed as { id?: unknown } | null)?.id
  const challenge = challengeOf(parsed)
  if (
    typeof id !== 'string' ||
    challenge === null ||
    !(await takeLoginChallenge(challenge))
  )
    throw refused()
  const stored = await findPasskey(id)
  if (!stored) throw refused()
  let newCounter: number
  try {
    ;({ newCounter } = await verifierOf(context).verifyAuthentication(
      parsed,
      challenge,
      stored
    ))
  } catch {
    throw refused()
  }
  await updatePasskeyCounter(id, newCounter)
  const user = await context.dataSources.userApi.findOneUserById({
    id: stored.userId
  })
  if (!user) throw refused()
  return { token: signToken(user), user }
}
