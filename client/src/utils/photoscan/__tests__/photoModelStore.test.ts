import { PHOTO_CONSENT_KEY, allowModel } from '../consent'
import type { Toolkit } from '../scan'
import {
  MODEL_CACHE,
  clearPhotoModel,
  downloadPhotoModel,
  modelState,
  photoModelCached,
  refreshModelState,
  removePhotoModel,
  resetModelState,
  subscribeModelState
} from '../modelStore'

/* The photo model, managed from Settings under AI & Models. */

const PHOTO =
  'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/model_quantized.onnx'
const OTHER =
  'https://huggingface.co/onnx-community/moonshine-tiny-ONNX/resolve/main/config.json'

const fakeCaches = (
  urls: string[],
  options: { has?: boolean; fail?: boolean } = {}
) => {
  const deleted: string[] = []
  const cache = {
    keys: async () => urls.map((url) => ({ url } as Request)),
    delete: async (request: Request) => {
      deleted.push(request.url)
      return true
    }
  }
  const caches = {
    has: async () => {
      if (options.fail) throw new Error('blocked')
      return options.has ?? true
    },
    open: async (name: string) => {
      expect(name).toBe(MODEL_CACHE)
      return cache
    }
  } as unknown as CacheStorage
  return { caches, deleted }
}

type Progress = (info: {
  status: string
  loaded?: number
  total?: number
}) => void

const toolkit = (
  run: (progress: Progress) => Promise<unknown>
): (() => Promise<Toolkit>) => {
  const env = { allowLocalModels: true }
  return async () =>
    ({
      env,
      pipeline: async (
        _task: string,
        _model: string,
        options: { progress_callback: Progress }
      ) => run(options.progress_callback)
    } as unknown as Toolkit)
}

beforeEach(() => {
  localStorage.clear()
  resetModelState()
})

describe('photo model cache', () => {
  it('is cached only when the cache holds a photo model file', async () => {
    expect(await photoModelCached(fakeCaches([PHOTO]).caches)).toBe(true)
    expect(await photoModelCached(fakeCaches([OTHER]).caches)).toBe(false)
    expect(
      await photoModelCached(fakeCaches([PHOTO], { has: false }).caches)
    ).toBe(false)
    expect(await photoModelCached(undefined)).toBe(false)
    expect(await photoModelCached(fakeCaches([], { fail: true }).caches)).toBe(
      false
    )
  })

  it('clears only the photo model files and forgets the permission', async () => {
    allowModel()
    const { caches, deleted } = fakeCaches([PHOTO, OTHER])
    await clearPhotoModel(caches)
    expect(deleted).toEqual([PHOTO])
    expect(localStorage.getItem(PHOTO_CONSENT_KEY)).toBeNull()
    await clearPhotoModel(fakeCaches([PHOTO], { has: false }).caches)
    await clearPhotoModel(undefined)
    await clearPhotoModel(fakeCaches([], { fail: true }).caches)
  })
})

describe('photo model state', () => {
  it('checks the device and reports missing or ready', async () => {
    expect(modelState()).toEqual({ kind: 'checking' })
    await refreshModelState(fakeCaches([]).caches)
    expect(modelState()).toEqual({ kind: 'missing' })
    await refreshModelState(fakeCaches([PHOTO]).caches)
    expect(modelState()).toEqual({ kind: 'ready' })
  })

  it('downloads with progress, then remembers the permission', async () => {
    const heard = jest.fn()
    const stop = subscribeModelState(heard)
    let finish: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      finish = resolve
    })
    const load = toolkit(async (progress) => {
      progress({ status: 'initiate' })
      progress({ status: 'progress', loaded: 5 })
      progress({ status: 'progress', loaded: 50, total: 100 })
      expect(modelState()).toEqual({ kind: 'downloading', progress: 0.5 })
      await refreshModelState(fakeCaches([]).caches)
      expect(modelState()).toEqual({ kind: 'downloading', progress: 0.5 })
      await downloadPhotoModel(load)
      expect(modelState()).toEqual({ kind: 'downloading', progress: 0.5 })
      await gate
    })
    const done = downloadPhotoModel(load)
    finish()
    await done
    expect(modelState()).toEqual({ kind: 'ready' })
    expect(localStorage.getItem(PHOTO_CONSENT_KEY)).toBe('true')
    expect(heard).toHaveBeenCalled()
    stop()
  })

  it('reports a failed download, unless the model is already cached', async () => {
    const broken = toolkit(() => Promise.reject(new Error('offline')))
    await downloadPhotoModel(broken, fakeCaches([]).caches)
    expect(modelState()).toEqual({ kind: 'failed' })
    await downloadPhotoModel(broken, fakeCaches([PHOTO]).caches)
    expect(modelState()).toEqual({ kind: 'ready' })
  })

  it('uses the browser cache and the real loader when none are given', async () => {
    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      value: fakeCaches([PHOTO]).caches
    })
    await refreshModelState()
    expect(modelState()).toEqual({ kind: 'ready' })
    await removePhotoModel()
    expect(modelState()).toEqual({ kind: 'missing' })
    await downloadPhotoModel()
    /* the stand-in cache still lists the file, so a failed load counts as ready */
    expect(modelState()).toEqual({ kind: 'ready' })
  })

  it('leaves a download alone when it starts while the device is checked', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const slow = {
      has: async () => {
        await gate
        return false
      },
      open: async () => ({ keys: async () => [] })
    } as unknown as CacheStorage
    let finish: () => void = () => undefined
    const download = new Promise<void>((resolve) => {
      finish = resolve
    })
    const checking = refreshModelState(slow)
    const loading = downloadPhotoModel(
      toolkit(async (progress) => {
        progress({ status: 'progress', total: 100 })
        await download
      })
    )
    release()
    await checking
    expect(modelState()).toEqual({ kind: 'downloading', progress: 0 })
    await refreshModelState(fakeCaches([]).caches)
    expect(modelState()).toEqual({ kind: 'downloading', progress: 0 })
    finish()
    await loading
    expect(modelState()).toEqual({ kind: 'ready' })
  })

  it('removes the model and shows it as missing', async () => {
    const { caches, deleted } = fakeCaches([PHOTO])
    await removePhotoModel(caches)
    expect(deleted).toEqual([PHOTO])
    expect(modelState()).toEqual({ kind: 'missing' })
  })
})
