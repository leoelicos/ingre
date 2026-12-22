/* Photo scan (A.1): explicit permission before the model is downloaded, asked once and remembered on the device. */
import { readStored, writeStored } from '../storage/storage'

export const PHOTO_CONSENT_KEY = 'ingre.photoscan.model'

export const modelAllowed = (): boolean =>
  readStored(
    PHOTO_CONSENT_KEY,
    (value) => (value === true ? true : null),
    false
  )

export const allowModel = (): void => writeStored(PHOTO_CONSENT_KEY, true)
