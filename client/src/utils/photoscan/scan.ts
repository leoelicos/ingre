/*
 * The free on-device photo model (A.1). transformers.js (Apache-2.0) with CLIP ViT-B/32
 * (MIT, 8-bit, about 154 MB): it scores a photo against the catalogue's ingredient names, so
 * every suggestion is something the app can add. Downloaded from Hugging Face on first use,
 * after the person agrees, and kept in the browser's Cache Storage. The photo never leaves
 * the device and no paid vision API is involved.
 */
import { catalogue } from '../library/recipeLibrary'
import { progressTracker } from '../voice/model'
import type { Detection } from './suggest'

export const PHOTO_MODEL = {
  id: 'Xenova/clip-vit-base-patch32',
  /** what the first scan downloads, rounded up */
  megabytes: 154,
  /** the quantised model file, so progress has a total before the download starts */
  modelBytes: 153_695_702
} as const

/** Scores a photo against the choices. */
export type Classify = (
  image: string,
  labels: string[],
  options: { hypothesis_template: string }
) => Promise<unknown>

/** The two parts of transformers.js the scan needs. */
export interface Toolkit {
  readonly env: { allowLocalModels: boolean }
  readonly pipeline: (
    task: 'zero-shot-image-classification',
    model: string,
    options: {
      dtype: 'q8'
      progress_callback: (info: {
        readonly status: string
        readonly file?: string
        readonly loaded?: number
        readonly total?: number
      }) => void
    }
  ) => Promise<Classify>
}

/** Reads the model's answer, skipping anything that is not a label with a score. */
export const parseDetections = (output: unknown): Detection[] =>
  Array.isArray(output)
    ? output.flatMap((one: unknown) => {
        const label = Reflect.get(Object(one), 'label')
        const score = Reflect.get(Object(one), 'score')
        return typeof label === 'string' && typeof score === 'number'
          ? [{ label, score }]
          : []
      })
    : []

/** Looks at a photo; `progress` hears the model download as a fraction from 0 to 1. */
export type Scanner = (
  photo: Blob,
  progress: (fraction: number) => void
) => Promise<Detection[]>

/** A scanner that loads the model on first use, once, with transformers.js from `toolkit`. */
export const makeScanner = (
  toolkit: () => Promise<Toolkit>,
  labels: readonly string[]
): Scanner => {
  let loading: Promise<Classify> | null = null
  const load = async (progress: (fraction: number) => void) => {
    const { pipeline, env } = await toolkit()
    /* the app's own server answers every path with index.html, so never look there for models */
    env.allowLocalModels = false
    return pipeline('zero-shot-image-classification', PHOTO_MODEL.id, {
      dtype: 'q8',
      progress_callback: progressTracker(
        ({ loaded, total }) => progress(Math.min(1, loaded / total)),
        PHOTO_MODEL.modelBytes
      )
    })
  }
  return async (photo, progress) => {
    const ready = loading ?? load(progress)
    loading = ready
    ready.catch(() => {
      loading = null
    })
    const classify = await ready
    const address = URL.createObjectURL(photo)
    try {
      return parseDetections(
        await classify(address, [...labels], {
          hypothesis_template: 'a photo of {}.'
        })
      )
    } finally {
      URL.revokeObjectURL(address)
    }
  }
}

/** The scanner the app uses: transformers.js loads only when a photo is first scanned. */
export const scanPhoto: Scanner = makeScanner(
  () => import('@huggingface/transformers'),
  catalogue.map((item) => item.name)
)
