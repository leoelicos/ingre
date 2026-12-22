import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmList } from '../ConfirmList'

/* A.1 confirmation list: mock detections in, edits and removals, the confirmed payload out. */

const DETECTIONS = [
  { name: 'tomatoes', confidence: 0.82 },
  { name: 'eggs', confidence: 0.31 }
]

const setup = (initial = DETECTIONS) => {
  const onConfirm = jest.fn()
  render(
    <ConfirmList
      initial={initial}
      onConfirm={onConfirm}
    />
  )
  return { onConfirm, user: userEvent.setup() }
}

const confirmButton = () =>
  screen.getByRole('button', { name: /^Add \d+ items? to Extra$/ })

it('shows each detection with its confidence and asks to confirm', () => {
  setup()
  expect(screen.getByLabelText('Name of item 1')).toHaveValue('tomatoes')
  expect(screen.getByLabelText('Name of item 2')).toHaveValue('eggs')
  expect(screen.getByText('82% match. Please confirm.')).toBeInTheDocument()
  expect(screen.getByText('31% match. Please confirm.')).toBeInTheDocument()
})

it('emits nothing until the person confirms', () => {
  const { onConfirm } = setup()
  expect(onConfirm).not.toHaveBeenCalled()
})

it('emits the confirmed names, as edited', async () => {
  const { onConfirm, user } = setup()
  await user.clear(screen.getByLabelText('Name of item 2'))
  await user.type(screen.getByLabelText('Name of item 2'), 'butter')
  await user.click(confirmButton())
  expect(onConfirm).toHaveBeenCalledWith(['tomatoes', 'butter'])
})

it('removes an item before it can be confirmed', async () => {
  const { onConfirm, user } = setup()
  await user.click(screen.getByRole('button', { name: 'Remove tomatoes' }))
  expect(screen.queryByLabelText('Name of item 2')).not.toBeInTheDocument()
  await user.click(confirmButton())
  expect(onConfirm).toHaveBeenCalledWith(['eggs'])
})

it('adds an item by typing, with Add item or Enter, marked as added by you', async () => {
  const { onConfirm, user } = setup([])
  await user.type(screen.getByLabelText('Type an item to add'), 'butter')
  await user.click(screen.getByRole('button', { name: 'Add item' }))
  await user.type(screen.getByLabelText('Type an item to add'), 'salt{Enter}')
  expect(screen.getAllByText('Added by you')).toHaveLength(2)
  await user.click(confirmButton())
  expect(onConfirm).toHaveBeenCalledWith(['butter', 'salt'])
})

it('ignores a blank item and keeps the field empty after an add', async () => {
  const { user } = setup([])
  await user.click(screen.getByRole('button', { name: 'Add item' }))
  expect(screen.queryByLabelText('Name of item 1')).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('Type an item to add'), 'salt{Enter}')
  expect(screen.getByLabelText('Type an item to add')).toHaveValue('')
})

it('cannot confirm with nothing on the list, or with only blank names', async () => {
  const { user } = setup(DETECTIONS.slice(0, 1))
  expect(
    screen.getByRole('button', { name: 'Add 1 item to Extra' })
  ).toBeEnabled()
  await user.clear(screen.getByLabelText('Name of item 1'))
  expect(confirmButton()).toBeDisabled()
  await user.click(screen.getByRole('button', { name: /^Remove/ }))
  expect(
    screen.getByText('No items yet. Scan a photo or type an item.')
  ).toBeInTheDocument()
})
