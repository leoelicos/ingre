import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import type { Scanner } from '../../../utils/photoscan/scan'
import { PhotoScanPanel } from '../PhotoScanPanel'

expect.extend(toHaveNoViolations)

/* A.1: the confirmation sheet has no axe violations, in each state a person sees. */

const scan: Scanner = async () => [
  { label: 'tomatoes', score: 0.8 },
  { label: 'eggs', score: 0.15 }
]
const file = new File(['x'], 'pantry.jpg', { type: 'image/jpeg' })

beforeEach(() => localStorage.clear())

it('is accessible at the start, when asking permission, and with suggestions to confirm', async () => {
  const user = userEvent.setup()
  const { container } = render(
    <PhotoScanPanel
      scan={scan}
      onAdd={() => undefined}
    />
  )
  expect(await axe(container)).toHaveNoViolations()
  await user.upload(screen.getByLabelText('Choose a photo'), file)
  expect(await axe(container)).toHaveNoViolations()
  await user.click(screen.getByRole('button', { name: 'Download and scan' }))
  await screen.findByLabelText('Name of item 1')
  expect(await axe(container)).toHaveNoViolations()
  await user.click(screen.getByRole('button', { name: 'Add 2 items to Extra' }))
  expect(await axe(container)).toHaveNoViolations()
})
