import { scanPhoto } from '../scan'

/*
 * The default scanner is wired to transformers.js (A.1). That library cannot load in jsdom, so
 * here it fails, as the voice worker's test does, rather than hanging or downloading a model.
 */

it('fails cleanly when transformers.js cannot load, so the panel can say so', async () => {
  URL.createObjectURL = jest.fn(() => 'blob:photo')
  URL.revokeObjectURL = jest.fn()
  await expect(
    scanPhoto(new Blob(['x']), () => undefined)
  ).rejects.toBeDefined()
})
