import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import type { Scanner } from '../../../utils/photoscan/scan'
import {
  MODEL_CACHE,
  resetModelState
} from '../../../utils/photoscan/modelStore'
import { PhotoScanPanel } from '../PhotoScanPanel'

expect.extend(toHaveNoViolations)

/* A.1: the confirmation sheet has no axe violations, in each state a person sees. */

const scan: Scanner = async () => [
  { label: 'tomatoes', score: 0.8 },
  { label: 'eggs', score: 0.15 }
]
const file = new File(['x'], 'pantry.jpg', { type: 'image/jpeg' })

const withModel = (cached: boolean) =>
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: {
      has: async () => cached,
      open: async () => ({
        keys: async () =>
          cached
            ? [
                {
                  url: `https://huggingface.co/${
                    MODEL_CACHE ? 'Xenova/clip-vit-base-patch32' : ''
                  }/onnx/model.onnx`
                } as Request
              ]
            : []
      })
    }
  })

beforeEach(() => {
  localStorage.clear()
  resetModelState()
})

const show = () =>
  render(
    <MemoryRouter>
      <PhotoScanPanel
        scan={scan}
        onAdd={() => undefined}
      />
    </MemoryRouter>
  )

it('is accessible when the model is not downloaded and it points to Settings', async () => {
  withModel(false)
  const { container } = show()
  await screen.findByRole('link', { name: 'Open AI & Models settings' })
  expect(await axe(container)).toHaveNoViolations()
})

it('is accessible at the start and with suggestions to confirm', async () => {
  withModel(true)
  const user = userEvent.setup()
  const { container } = show()
  await screen.findByLabelText('Choose a photo')
  expect(await axe(container)).toHaveNoViolations()
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  await screen.findByLabelText('Name of item 1')
  expect(await axe(container)).toHaveNoViolations()
  await user.click(screen.getByRole('button', { name: 'Add 2 items to Extra' }))
  expect(await axe(container)).toHaveNoViolations()
})
