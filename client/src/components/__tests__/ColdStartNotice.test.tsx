import '@testing-library/jest-dom'
import { act, render, screen } from '@testing-library/react'
import { ColdStartNotice } from '../ColdStartNotice'
import {
  COLD_START_DELAY_MS,
  resetPending,
  trackRequest
} from '../../utils/coldStart/coldStart'

describe('ColdStartNotice (B.1)', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    localStorage.clear()
    resetPending()
    window.history.pushState({}, '', '/?flags=coldstart')
  })
  afterEach(() => {
    jest.useRealTimers()
    window.history.pushState({}, '', '/')
  })

  it('shows nothing while no request is waiting', () => {
    render(<ColdStartNotice />)
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS * 2))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows nothing while a request is still quick', () => {
    render(<ColdStartNotice />)
    let end = () => undefined as void
    act(() => {
      end = trackRequest()
    })
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS - 1))
    expect(screen.queryByRole('status')).toBeNull()
    act(() => end())
  })

  it('shows a waking-up message with a spinner once a request is slow', () => {
    render(<ColdStartNotice />)
    act(() => {
      trackRequest()
    })
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS))
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(
      'Waking up the server. The first request after it has been idle can take about a minute.'
    )
    const spinner = screen.getByTestId('cold-start-spinner')
    expect(spinner).toBeInTheDocument()
    expect(spinner.className).toContain('motion-safe:animate-spin')
  })

  it('hides the message when the slow request finishes', () => {
    render(<ColdStartNotice />)
    let end = () => undefined as void
    act(() => {
      end = trackRequest()
    })
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS))
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => end())
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows nothing when the coldstart flag is off', () => {
    window.history.pushState({}, '', '/?flags=')
    render(<ColdStartNotice />)
    act(() => {
      trackRequest()
    })
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS * 2))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('sits above the floating + button, with a round spinner that is not squashed', () => {
    render(<ColdStartNotice />)
    act(() => {
      trackRequest()
    })
    act(() => jest.advanceTimersByTime(COLD_START_DELAY_MS))
    const status = screen.getByRole('status')
    expect(status).toHaveClass('fixed', 'inset-x-3', 'rounded-card')
    expect(status.className).toContain('top-[calc(var(--safe-top)+4.75rem)]')
    expect(status.className).not.toContain('bottom-16')
    expect(status.className).not.toContain('rounded-full')
    expect(screen.getByTestId('cold-start-spinner')).toHaveClass('shrink-0')
  })
})
