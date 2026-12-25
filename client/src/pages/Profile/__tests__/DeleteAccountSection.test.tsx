/* D.17: deleting an account from Profile takes an explicit second confirmation. */
import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import { logIn } from '../../../test/providers'
import { savedQuery } from '../../../test/savedMocks'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { ProfilePage } from '../ProfilePage'
import { DELETE_ACCOUNT } from '../DeleteAccountSection'

expect.extend(toHaveNoViolations)

const deleted: MockedResponse = {
  request: { query: DELETE_ACCOUNT },
  result: { data: { deleteAccount: true } }
}
const refused: MockedResponse = {
  request: { query: DELETE_ACCOUNT },
  result: { data: { deleteAccount: false } }
}
const errored: MockedResponse = {
  request: { query: DELETE_ACCOUNT },
  result: { errors: [{ message: 'boom' }] }
}
const network: MockedResponse = {
  request: { query: DELETE_ACCOUNT },
  error: new Error('offline')
}

const renderProfile = (mocks: readonly MockedResponse[] = []) =>
  render(
    <MockedProvider mocks={[savedQuery([]), ...mocks]}>
      <MemoryRouter initialEntries={['/profile']}>
        <AuthProvider>
          <ProfilePage />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const section = () =>
  within(screen.getByRole('region', { name: 'Delete account' }))

describe('Delete account on Profile (D.17)', () => {
  beforeEach(() => localStorage.clear())

  it('is not offered when signed out', () => {
    renderProfile()
    expect(screen.queryByRole('region', { name: 'Delete account' })).toBeNull()
  })

  it('asks for confirmation first, and Cancel goes back without deleting', async () => {
    const user = userEvent.setup()
    logIn(false)
    renderProfile()
    await user.click(section().getByRole('button', { name: 'Delete account' }))
    expect(
      section().getByText(
        'Are you sure? Your account and its saved data will be deleted.'
      )
    ).toBeVisible()
    await user.click(section().getByRole('button', { name: 'Cancel' }))
    expect(
      section().getByRole('button', { name: 'Delete account' })
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
  })

  it('deletes the account after the explicit confirmation, then signs out', async () => {
    const user = userEvent.setup()
    logIn(false)
    renderProfile([deleted])
    await user.click(section().getByRole('button', { name: 'Delete account' }))
    await user.click(
      section().getByRole('button', { name: 'Yes, delete my account' })
    )
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeVisible()
    expect(localStorage.getItem('id_token')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Delete account' })).toBeNull()
  })

  it.each([
    ['the server says it was not deleted', refused],
    ['the server returns an error', errored],
    ['the network fails', network]
  ])('keeps the account and shows an error when %s', async (_name, mock) => {
    const user = userEvent.setup()
    logIn(false)
    renderProfile([mock])
    await user.click(section().getByRole('button', { name: 'Delete account' }))
    await user.click(
      section().getByRole('button', { name: 'Yes, delete my account' })
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your account could not be deleted. Please try again.'
    )
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
    await user.click(section().getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('has no axe violations, before and during confirmation', async () => {
    const user = userEvent.setup()
    logIn(false)
    const { container } = renderProfile()
    expect(await axe(container)).toHaveNoViolations()
    await user.click(section().getByRole('button', { name: 'Delete account' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})
