import '@testing-library/jest-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { findIngredient } from '../../../utils/photoscan/suggest'
import type { Scanner } from '../../../utils/photoscan/scan'
import {
  MODEL_CACHE,
  resetModelState
} from '../../../utils/photoscan/modelStore'
import { PhotoScanPanel } from '../PhotoScanPanel'

/* A.1 integration: mocked model output in, the mutation payload (catalogue items handed to Extra) out. */

const file = new File(['x'], 'pantry.jpg', { type: 'image/jpeg' })

/** A Cache Storage holding the photo model, or nothing. */
export const fakeCaches = (cached: boolean): CacheStorage => {
  const urls = cached
    ? [
        'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/model_quantized.onnx'
      ]
    : ['https://huggingface.co/other/model/resolve/main/config.json']
  const cache = {
    keys: async () => urls.map((url) => ({ url } as Request)),
    delete: async () => true
  }
  return {
    has: async (name: string) => name === MODEL_CACHE,
    open: async () => cache
  } as unknown as CacheStorage
}

const setup = (
  scan: Scanner,
  options: Parameters<typeof userEvent.setup>[0] = {}
) => {
  const onAdd = jest.fn()
  render(
    <MemoryRouter>
      <PhotoScanPanel
        scan={scan}
        onAdd={onAdd}
      />
    </MemoryRouter>
  )
  return { onAdd, user: userEvent.setup(options) }
}

const detections: Scanner = async () => [
  { label: 'tomatoes', score: 0.8 },
  { label: 'eggs', score: 0.15 }
]

beforeEach(() => {
  localStorage.clear()
  resetModelState()
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: fakeCaches(true)
  })
})

it('offers a camera and a file input for images, and a manual field, once the model is on the device', async () => {
  setup(detections)
  const camera = await screen.findByLabelText('Take a photo')
  expect(camera).toHaveAttribute('type', 'file')
  expect(camera).toHaveAttribute('accept', 'image/*')
  expect(camera).toHaveAttribute('capture', 'environment')
  const choose = screen.getByLabelText('Choose a photo')
  expect(choose).toHaveAttribute('accept', 'image/*')
  expect(choose).not.toHaveAttribute('capture')
  expect(screen.getByLabelText('Type an item to add')).toBeInTheDocument()
  expect(
    screen.getByText('The photo stays on this device. Nothing is uploaded.')
  ).toBeInTheDocument()
})

it('points to AI & Models in Settings, with manual entry, while the model is not downloaded', async () => {
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: fakeCaches(false)
  })
  const { onAdd } = setup(detections)
  expect(
    await screen.findByText(/download the model first in Settings/)
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Open AI & Models settings' })
  ).toHaveAttribute('href', '/profile?tab=ai')
  expect(screen.queryByLabelText('Choose a photo')).toBeNull()
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Type an item to add'), 'butter{Enter}')
  await user.click(screen.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(onAdd).toHaveBeenCalledWith(findIngredient('butter'))
})

it('scans straight away, lists suggestions to confirm, and only then hands items over', async () => {
  const { onAdd, user } = setup(detections)
  await user.upload(await screen.findByLabelText('Take a photo'), file)
  expect(await screen.findByLabelText('Name of item 1')).toHaveValue('tomatoes')
  expect(onAdd).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Remove eggs' }))
  await user.click(screen.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(onAdd).toHaveBeenCalledTimes(1)
  expect(onAdd).toHaveBeenCalledWith(findIngredient('tomatoes'))
  expect(screen.getByRole('status')).toHaveTextContent('1 item added to Extra')
})

it('scans the next photo straight away too', async () => {
  const scan = jest.fn(detections)
  const { user } = setup(scan)
  await user.upload(await screen.findByLabelText('Choose a photo'), file)
  await screen.findByLabelText('Name of item 1')
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  await waitFor(() => expect(scan).toHaveBeenCalledTimes(2))
})

it('shows the download progress while the model loads', async () => {
  let finish: () => void = () => undefined
  const scan: Scanner = (_photo, progress) =>
    new Promise((resolve) => {
      progress(0.25)
      finish = () => resolve([])
    })
  const { user } = setup(scan)
  await user.upload(await screen.findByLabelText('Choose a photo'), file)
  expect(
    await screen.findByRole('progressbar', { name: 'Downloading the model' })
  ).toHaveAttribute('value', '25')
  finish()
  await screen.findByText(
    'Nothing recognised in that photo. Type what you have instead.'
  )
})

it('says so when the scan fails, and manual entry still works', async () => {
  const { onAdd, user } = setup(() => Promise.reject(new Error('offline')))
  await user.upload(await screen.findByLabelText('Choose a photo'), file)
  expect(
    await screen.findByText(
      'The scan did not work. Type what you have instead.'
    )
  ).toBeInTheDocument()
  await user.type(screen.getByLabelText('Type an item to add'), 'butter{Enter}')
  await user.click(screen.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(onAdd).toHaveBeenCalledWith(findIngredient('butter'))
})

it('names what is not in the catalogue instead of adding it', async () => {
  const { onAdd, user } = setup(detections)
  await user.type(
    screen.getByLabelText('Type an item to add'),
    'dragon scales{Enter}'
  )
  await user.type(screen.getByLabelText('Type an item to add'), 'salt{Enter}')
  await user.click(screen.getByRole('button', { name: 'Add 2 items to Extra' }))
  expect(onAdd).toHaveBeenCalledTimes(1)
  expect(onAdd).toHaveBeenCalledWith(findIngredient('salt'))
  expect(screen.getByRole('status')).toHaveTextContent('1 item added to Extra')
  expect(screen.getByRole('status')).toHaveTextContent(
    'Not in our list, so not added: dragon scales'
  )
})

it('ignores a pick that is not a photo', async () => {
  const scan = jest.fn(detections)
  const { user } = setup(scan, { applyAccept: false })
  await user.upload(
    await screen.findByLabelText('Choose a photo'),
    new File(['x'], 'a.txt', { type: 'text/plain' })
  )
  expect(scan).not.toHaveBeenCalled()
})

it('ignores a pick that was cancelled', async () => {
  const scan = jest.fn(detections)
  setup(scan)
  fireEvent.change(await screen.findByLabelText('Choose a photo'), {
    target: { files: [] }
  })
  expect(scan).not.toHaveBeenCalled()
})

it('adds nothing and says why when every confirmed name is unknown', async () => {
  const { onAdd, user } = setup(detections)
  await user.type(
    screen.getByLabelText('Type an item to add'),
    'dragon scales{Enter}'
  )
  await user.click(screen.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(onAdd).not.toHaveBeenCalled()
  expect(screen.getByRole('status')).toHaveTextContent(
    'Not in our list, so not added: dragon scales'
  )
  expect(screen.getByRole('status')).not.toHaveTextContent('added to Extra')
})
