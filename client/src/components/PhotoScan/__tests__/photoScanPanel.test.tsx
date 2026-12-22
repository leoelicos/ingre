import '@testing-library/jest-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PHOTO_CONSENT_KEY } from '../../../utils/photoscan/consent'
import { findIngredient } from '../../../utils/photoscan/suggest'
import type { Scanner } from '../../../utils/photoscan/scan'
import { PhotoScanPanel } from '../PhotoScanPanel'

/* A.1 integration: mocked model output in, the mutation payload (catalogue items handed to Extra) out. */

const file = new File(['x'], 'pantry.jpg', { type: 'image/jpeg' })

const setup = (
  scan: Scanner,
  options: Parameters<typeof userEvent.setup>[0] = {}
) => {
  const onAdd = jest.fn()
  render(
    <PhotoScanPanel
      scan={scan}
      onAdd={onAdd}
    />
  )
  return { onAdd, user: userEvent.setup(options) }
}

const detections: Scanner = async () => [
  { label: 'tomatoes', score: 0.8 },
  { label: 'eggs', score: 0.15 }
]

beforeEach(() => localStorage.clear())

it('offers a camera and a file input for images, and a manual field, before any scan', () => {
  setup(detections)
  const camera = screen.getByLabelText('Take a photo')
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

it('asks before downloading the model, and does nothing if the person says not now', async () => {
  const scan = jest.fn(detections)
  const { user } = setup(scan)
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  expect(screen.getByText(/downloads a 154 MB model/)).toBeInTheDocument()
  expect(scan).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Not now' }))
  expect(scan).not.toHaveBeenCalled()
  expect(localStorage.getItem(PHOTO_CONSENT_KEY)).toBeNull()
  expect(screen.getByLabelText('Choose a photo')).toBeInTheDocument()
})

it('scans after consent, lists suggestions to confirm, and only then hands items over', async () => {
  const { onAdd, user } = setup(detections)
  await user.upload(screen.getByLabelText('Take a photo'), file)
  await user.click(screen.getByRole('button', { name: 'Download and scan' }))
  expect(await screen.findByLabelText('Name of item 1')).toHaveValue('tomatoes')
  expect(onAdd).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Remove eggs' }))
  await user.click(screen.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(onAdd).toHaveBeenCalledTimes(1)
  expect(onAdd).toHaveBeenCalledWith(findIngredient('tomatoes'))
  expect(screen.getByRole('status')).toHaveTextContent('1 item added to Extra')
})

it('remembers the permission, so the next photo goes straight to the scan', async () => {
  const scan = jest.fn(detections)
  const { user } = setup(scan)
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  await user.click(screen.getByRole('button', { name: 'Download and scan' }))
  await screen.findByLabelText('Name of item 1')
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  await waitFor(() => expect(scan).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('button', { name: 'Download and scan' })).toBeNull()
})

it('shows the download progress while the model loads', async () => {
  localStorage.setItem(PHOTO_CONSENT_KEY, 'true')
  let finish: () => void = () => undefined
  const scan: Scanner = (_photo, progress) =>
    new Promise((resolve) => {
      progress(0.25)
      finish = () => resolve([])
    })
  const { user } = setup(scan)
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  expect(
    await screen.findByRole('progressbar', { name: 'Downloading the model' })
  ).toHaveAttribute('value', '25')
  finish()
  await screen.findByText(
    'Nothing recognised in that photo. Type what you have instead.'
  )
})

it('says so when the scan fails, and manual entry still works', async () => {
  localStorage.setItem(PHOTO_CONSENT_KEY, 'true')
  const { onAdd, user } = setup(() => Promise.reject(new Error('offline')))
  await user.upload(screen.getByLabelText('Choose a photo'), file)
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
    screen.getByLabelText('Choose a photo'),
    new File(['x'], 'a.txt', { type: 'text/plain' })
  )
  expect(scan).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Download and scan' })).toBeNull()
})

it('ignores a pick that was cancelled', () => {
  const scan = jest.fn(detections)
  setup(scan)
  fireEvent.change(screen.getByLabelText('Choose a photo'), {
    target: { files: [] }
  })
  expect(scan).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Download and scan' })).toBeNull()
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
