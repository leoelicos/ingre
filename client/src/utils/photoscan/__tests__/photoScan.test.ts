import { PHOTO_MODEL, makeScanner, parseDetections } from '../scan'
import type { Toolkit } from '../scan'

/* Photo scan (A.1): the free on-device model, mocked. transformers.js itself cannot load in jsdom. */

const LABELS = ['tomatoes', 'eggs']

interface Calls {
  readonly pipeline: jest.Mock
  readonly classify: jest.Mock
  readonly toolkit: () => Promise<Toolkit>
  readonly env: { allowLocalModels: boolean }
}

const fake = (output: unknown = []): Calls => {
  const classify = jest.fn().mockResolvedValue(output)
  const env = { allowLocalModels: true }
  const pipeline = jest.fn().mockResolvedValue(classify)
  return {
    pipeline,
    classify,
    env,
    toolkit: () => Promise.resolve({ env, pipeline })
  }
}

const photo = new Blob(['x'], { type: 'image/jpeg' })

beforeEach(() => {
  URL.createObjectURL = jest.fn(() => 'blob:photo')
  URL.revokeObjectURL = jest.fn()
})

describe('parseDetections', () => {
  it('reads label and score pairs and skips anything else', () => {
    expect(
      parseDetections([
        { label: 'eggs', score: 0.7 },
        { label: 'x' },
        'nope',
        { label: 4, score: 1 }
      ])
    ).toEqual([{ label: 'eggs', score: 0.7 }])
    expect(parseDetections('nothing')).toEqual([])
  })
})

describe('makeScanner', () => {
  it('asks the model about the photo with the catalogue names as the choices', async () => {
    const calls = fake([{ label: 'eggs', score: 0.9 }])
    const scan = makeScanner(calls.toolkit, LABELS)
    const found = await scan(photo, () => undefined)
    expect(found).toEqual([{ label: 'eggs', score: 0.9 }])
    expect(calls.pipeline).toHaveBeenCalledWith(
      'zero-shot-image-classification',
      PHOTO_MODEL.id,
      expect.objectContaining({ dtype: 'q8' })
    )
    expect(calls.classify).toHaveBeenCalledWith('blob:photo', LABELS, {
      hypothesis_template: 'a photo of {}.'
    })
    expect(calls.env.allowLocalModels).toBe(false)
  })

  it('loads the model once for many photos', async () => {
    const calls = fake()
    const scan = makeScanner(calls.toolkit, LABELS)
    await scan(photo, () => undefined)
    await scan(photo, () => undefined)
    expect(calls.pipeline).toHaveBeenCalledTimes(1)
    expect(calls.classify).toHaveBeenCalledTimes(2)
  })

  it('reports the download as a fraction from 0 to 1', async () => {
    const calls = fake()
    calls.pipeline.mockImplementation(async (_task, _id, options) => {
      options.progress_callback({
        status: 'progress',
        file: 'model.onnx',
        loaded: PHOTO_MODEL.modelBytes / 2,
        total: PHOTO_MODEL.modelBytes
      })
      return calls.classify
    })
    const progress = jest.fn()
    await makeScanner(calls.toolkit, LABELS)(photo, progress)
    expect(progress).toHaveBeenCalledWith(0.5)
  })

  it('lets go of the photo address even when the model fails', async () => {
    const calls = fake()
    calls.classify.mockRejectedValue(new Error('boom'))
    const scan = makeScanner(calls.toolkit, LABELS)
    await expect(scan(photo, () => undefined)).rejects.toThrow('boom')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo')
  })

  it('tries the load again after it failed', async () => {
    const calls = fake()
    calls.pipeline.mockRejectedValueOnce(new Error('offline'))
    const scan = makeScanner(calls.toolkit, LABELS)
    await expect(scan(photo, () => undefined)).rejects.toThrow('offline')
    await expect(scan(photo, () => undefined)).resolves.toEqual([])
  })
})
