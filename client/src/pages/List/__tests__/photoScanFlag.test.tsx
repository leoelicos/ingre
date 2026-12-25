import '@testing-library/jest-dom'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import { extra, renderList } from '../../../test/renderList'
import { FLAGS_KEY } from '../../../utils/flags/flags'

/* A.1 sits behind the photoscan flag: off, the Extra sheet is as it was; on, it offers the scan. */

expect.extend(toHaveNoViolations)

beforeEach(() => localStorage.clear())

it('is not in the Extra sheet while the flag is off', () => {
  renderList()
  extra()
  expect(screen.queryByLabelText('Choose a photo')).not.toBeInTheDocument()
})

it('is in the Extra sheet when the flag is on, and a confirmed item lands in Extra', async () => {
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['photoscan']))
  renderList()
  const sheet = extra()
  expect(
    await sheet.findByRole('link', { name: 'Open AI & Models settings' })
  ).toHaveAttribute('href', '/profile?tab=ai')
  const user = userEvent.setup()
  await user.type(sheet.getByLabelText('Type an item to add'), 'butter{Enter}')
  await user.click(sheet.getByRole('button', { name: 'Add 1 item to Extra' }))
  expect(await screen.findByText('Butter added to Extra')).toBeInTheDocument()
})

it('has no axe violations in the Extra sheet with the scan showing', async () => {
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['photoscan']))
  renderList()
  extra()
  expect(await axe(document.body)).toHaveNoViolations()
})
