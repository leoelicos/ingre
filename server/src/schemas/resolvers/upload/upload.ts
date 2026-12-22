/** B.10: uploadFile / upload. Off unless OBJECT_STORAGE=on. */
import { GraphQLError } from 'graphql'
import { NotFoundError } from '../../../errors'
import { requireUser } from '../../../utils/requireUser'
import {
  PostgresObjectStorage,
  newUploadKey,
  type ObjectStorage,
  type StoredUpload
} from '../../../storage/objectStorage'
import type { MyContext } from '../../types'

export const MAX_UPLOAD_BYTES = 1024 * 1024
const MAX_BASE64_LENGTH = Math.ceil(MAX_UPLOAD_BYTES / 3) * 4

export const ALLOWED_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'application/json'
]

export const objectStorageEnabled = (
  env: NodeJS.ProcessEnv = process.env
): boolean => env['OBJECT_STORAGE'] === 'on'

type UploadContext = MyContext & { storage?: ObjectStorage }

export interface UploadResult extends StoredUpload {
  url: string
}

const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

const storageOf = ({ storage }: UploadContext): ObjectStorage =>
  storage ?? new PostgresObjectStorage()

const checkEnabled = () => {
  if (!objectStorageEnabled())
    throw new GraphQLError('Object storage is off (set OBJECT_STORAGE=on)', {
      extensions: { code: 'OBJECT_STORAGE_OFF' }
    })
}

const toResult = ({
  key,
  contentType,
  dataBase64,
  size
}: StoredUpload): UploadResult => ({
  key,
  contentType,
  dataBase64,
  size,
  url: `data:${contentType};base64,${dataBase64}`
})

const BASE64 =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

export const uploadFile = async (
  _: unknown,
  { input }: { input: { contentType: string; dataBase64: string } },
  context: UploadContext
): Promise<UploadResult> => {
  checkEnabled()
  const { _id: ownerId } = requireUser(context.user)
  const { contentType, dataBase64 } = input
  if (!ALLOWED_CONTENT_TYPES.includes(contentType))
    throw badInput(`Content type ${contentType} is not allowed`)
  if (dataBase64.length > MAX_BASE64_LENGTH)
    throw badInput('Upload is larger than 1 MB')
  if (dataBase64 === '' || !BASE64.test(dataBase64))
    throw badInput('dataBase64 must be non-empty base64')
  const size = Buffer.from(dataBase64, 'base64').length
  if (size > MAX_UPLOAD_BYTES) throw badInput('Upload is larger than 1 MB')
  const key = newUploadKey()
  await storageOf(context).put({
    key,
    ownerId,
    contentType,
    dataBase64,
    size
  })
  return toResult({ key, contentType, dataBase64, size })
}

export const upload = async (
  _: unknown,
  { key }: { key: string },
  context: UploadContext
): Promise<UploadResult> => {
  checkEnabled()
  const { _id: ownerId } = requireUser(context.user)
  const found = await storageOf(context).get(key, ownerId)
  if (!found) throw new NotFoundError('could not find upload')
  return toResult(found)
}
