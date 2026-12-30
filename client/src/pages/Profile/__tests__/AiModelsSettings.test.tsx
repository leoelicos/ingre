import '@testing-library/jest-dom'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { PHOTO_CONSENT_KEY } from '../../../utils/photoscan/consent'
import {
  MODEL_CACHE,
  downloadPhotoModel,
  resetModelState
} from '../../../utils/photoscan/modelStore'
import { AiModelsSettings } from '../AiModelsSettings'

expect.extend(toHaveNoViolations)

/* Settings, AI & Models: status, download with permission, and removal. */

const PHOTO =
  'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/model_quantized.onnx'

let stored: string[] = []
const deleted: string[] = []

beforeEach(() => {
  localStorage.clear()
  resetModelState()
  stored = []
  deleted.length = 0
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: {
      has: async () => true,
      open: async (name: string) => {
        expect(name).toBe(MODEL_CACHE)
        return {
          keys: async () => stored.map((url) => ({ url } as Request)),
          delete: async (request: Request) => {
            deleted.push(request.url)
            stored = stored.filter((url) => url !== request.url)
            return true
          }
        }
      }
    }
  })
})

it('says the model is not downloaded, and offers to download it', async () => {
  render(<AiModelsSettings />)
  expect(await screen.findByText('Not downloaded.')).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Download model (154 MB)' })
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove model' })).toBeNull()
})

it('says the model is ready when it is cached, and removes it', async () => {
  stored = [PHOTO]
  localStorage.setItem(PHOTO_CONSENT_KEY, 'true')
  const user = userEvent.setup()
  const { container } = render(<AiModelsSettings />)
  expect(await screen.findByText('Downloaded and ready.')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await user.click(screen.getByRole('button', { name: 'Remove model' }))
  expect(await screen.findByText('Not downloaded.')).toBeInTheDocument()
  expect(deleted).toEqual([PHOTO])
  expect(localStorage.getItem(PHOTO_CONSENT_KEY)).toBeNull()
})

it('shows a failed download from the real loader in tests, and offers a retry', async () => {
  const user = userEvent.setup()
  render(<AiModelsSettings />)
  await screen.findByText('Not downloaded.')
  await user.click(
    screen.getByRole('button', { name: 'Download model (154 MB)' })
  )
  expect(
    await screen.findByText(
      'The download did not finish. Check your connection and try again.'
    )
  ).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Try the download again' })
  ).toBeInTheDocument()
})

it('shows download progress while the model downloads', async () => {
  render(<AiModelsSettings />)
  await screen.findByText('Not downloaded.')
  let finish: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    finish = resolve
  })
  let done: Promise<void> = Promise.resolve()
  await act(async () => {
    done = downloadPhotoModel(async () => ({
      env: { allowLocalModels: true },
      pipeline: async (_task, _model, options) => {
        options.progress_callback({
          status: 'progress',
          loaded: 77,
          total: 100
        })
        await gate
        return async () => []
      }
    }))
  })
  expect(screen.getByText('Downloading: 77%')).toBeInTheDocument()
  expect(
    screen.getByRole('progressbar', {
      name: 'Downloading the photo scan model'
    })
  ).toHaveAttribute('value', '77')
  expect(screen.queryByRole('button', { name: /Download/ })).toBeNull()
  await act(async () => {
    finish()
    await done
  })
  expect(screen.getByText('Downloaded and ready.')).toBeInTheDocument()
})
