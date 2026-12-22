import { MockedProvider } from '@apollo/client/testing'
import { render, waitFor } from '@testing-library/react'
import { FEATURE_FLAGS_QUERY, useServerFlags } from '../useServerFlags'
import { SERVER_FLAGS_KEY } from '../flags'

/* B.15: the client asks the server for its flags and keeps them. */

const Probe = () => {
  useServerFlags()
  return null
}

describe('B.15 useServerFlags', () => {
  beforeEach(() => localStorage.clear())

  it('keeps the flags the server lists', async () => {
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: FEATURE_FLAGS_QUERY },
            result: { data: { featureFlags: ['analytics', 'nope'] } }
          }
        ]}
      >
        <Probe />
      </MockedProvider>
    )
    await waitFor(() =>
      expect(localStorage.getItem(SERVER_FLAGS_KEY)).toBe(
        JSON.stringify(['analytics'])
      )
    )
  })

  it('keeps the device flags when the server fails', async () => {
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: FEATURE_FLAGS_QUERY },
            error: new Error('offline')
          }
        ]}
      >
        <Probe />
      </MockedProvider>
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(localStorage.getItem(SERVER_FLAGS_KEY)).toBeNull()
  })
})
