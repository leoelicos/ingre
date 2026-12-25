/*
 * The on-device photo model (A.1), managed from Settings, under AI & Models. The person
 * downloads it there, with permission, sees its status, and can remove it again. The
 * photo scan panel no longer downloads it: it points to Settings until the model is there.
 * transformers.js keeps the model in the browser's Cache Storage ("transformers-cache").
 */
import { PHOTO_CONSENT_KEY, allowModel } from './consent'
import type { Toolkit } from './scan'
import { PHOTO_MODEL } from './scan'

/** The Cache Storage cache transformers.js keeps downloaded models in. */
export const MODEL_CACHE = 'transformers-cache'

/** Whether the photo model's files are kept on this device. */
export const photoModelCached = async (
  caches: CacheStorage | undefined = globalThis.caches
): Promise<boolean> => {
  if (caches === undefined) return false
  try {
    if (!(await caches.has(MODEL_CACHE))) return false
    const cache = await caches.open(MODEL_CACHE)
    const keys = await cache.keys()
    return keys.some((request) => request.url.includes(PHOTO_MODEL.id))
  } catch {
    return false
  }
}

/** Removes the photo model's files from this device and forgets the permission. */
export const clearPhotoModel = async (
  caches: CacheStorage | undefined = globalThis.caches,
  storage: Storage = localStorage
): Promise<void> => {
  storage.removeItem(PHOTO_CONSENT_KEY)
  if (caches === undefined) return
  try {
    if (!(await caches.has(MODEL_CACHE))) return
    const cache = await caches.open(MODEL_CACHE)
    const keys = await cache.keys()
    await Promise.all(
      keys
        .filter((request) => request.url.includes(PHOTO_MODEL.id))
        .map((request) => cache.delete(request))
    )
  } catch {
    /* nothing kept, or the cache cannot be opened */
  }
}

export type ModelState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'downloading'; readonly progress: number }
  | { readonly kind: 'ready' }
  | { readonly kind: 'failed' }

let state: ModelState = { kind: 'checking' }
const listeners = new Set<() => void>()

const setState = (next: ModelState): void => {
  state = next
  listeners.forEach((listener) => listener())
}

export const modelState = (): ModelState => state

export const subscribeModelState = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Read through a call, because a download can start while the cache is checked. */
const downloading = (): boolean => state.kind === 'downloading'

/** Looks on the device for the model, unless a download is running. */
export const refreshModelState = async (
  caches: CacheStorage | undefined = globalThis.caches
): Promise<void> => {
  if (downloading()) return
  const cached = await photoModelCached(caches)
  if (downloading()) return
  setState({ kind: cached ? 'ready' : 'missing' })
}

const loadToolkit = (): Promise<Toolkit> => import('@huggingface/transformers')

/** Downloads the photo model, with the person's permission, reporting progress. */
export const downloadPhotoModel = async (
  toolkit: () => Promise<Toolkit> = loadToolkit,
  caches: CacheStorage | undefined = globalThis.caches
): Promise<void> => {
  if (state.kind === 'downloading') return
  setState({ kind: 'downloading', progress: 0 })
  try {
    const { pipeline, env } = await toolkit()
    /* the app's own server answers every path with index.html, so never look there for models */
    env.allowLocalModels = false
    await pipeline('zero-shot-image-classification', PHOTO_MODEL.id, {
      dtype: 'q8',
      progress_callback: ({ status, loaded, total }) => {
        if (status !== 'progress' || !total) return
        setState({
          kind: 'downloading',
          progress: Math.min(1, (loaded ?? 0) / total)
        })
      }
    })
    allowModel()
    setState({ kind: 'ready' })
  } catch {
    setState({ kind: (await photoModelCached(caches)) ? 'ready' : 'failed' })
  }
}

/** Removes the model, then shows that it is not on this device. */
export const removePhotoModel = async (
  caches: CacheStorage | undefined = globalThis.caches
): Promise<void> => {
  await clearPhotoModel(caches)
  setState({ kind: 'missing' })
}

/** For tests: back to the unchecked state. */
export const resetModelState = (): void => {
  state = { kind: 'checking' }
}
