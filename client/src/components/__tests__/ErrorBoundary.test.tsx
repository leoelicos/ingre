import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { lazy, useState, type FC } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import {
  ErrorBoundary,
  PanelBoundary,
  RouteErrorBoundary,
  RouteFallback,
  RouteFocus
} from '../ErrorBoundary'
import { PageMain } from '../SkipLink'

expect.extend(toHaveNoViolations)

/** Suppresses React's expected console.error when a test intentionally throws inside render. */
const silenceError = () => {
  const original = console.error
  console.error = () => undefined
  return () => {
    console.error = original
  }
}

const Boom: FC<{ fail: boolean; label?: string }> = ({
  fail,
  label = 'Loaded content'
}) => {
  if (fail) throw new Error('ChunkLoadError: Loading chunk failed')
  return <p>{label}</p>
}

describe('ErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>Healthy route</p>
      </ErrorBoundary>
    )
    expect(screen.getByText('Healthy route')).toBeInTheDocument()
  })

  it('catches a render/chunk error and recovers via Try again', async () => {
    const restore = silenceError()
    const user = userEvent.setup()
    let shouldFail = true

    const Flaky: FC = () => (
      <Boom
        fail={shouldFail}
        label="Recovered view"
      />
    )

    try {
      const { container } = render(
        <ErrorBoundary>
          <Flaky />
        </ErrorBoundary>
      )

      const alert = screen.getByRole('alert')
      expect(alert).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { name: 'This page could not load' })
      ).toBeInTheDocument()

      const retry = screen.getByRole('button', { name: 'Try again' })
      const reload = screen.getByRole('button', { name: 'Reload page' })
      expect(retry).toHaveClass('min-h-[44px]')
      expect(reload).toHaveClass('min-h-[44px]')
      expect(await axe(container)).toHaveNoViolations()

      shouldFail = false
      await user.click(retry)
      expect(screen.getByText('Recovered view')).toBeInTheDocument()
    } finally {
      restore()
    }
  })

  it('invokes reloader.reload when Reload page is pressed', async () => {
    const restore = silenceError()
    const user = userEvent.setup()
    let reloaded = 0

    try {
      render(
        <ErrorBoundary reloader={{ reload: () => (reloaded += 1) }}>
          <Boom fail={true} />
        </ErrorBoundary>
      )

      await user.click(screen.getByRole('button', { name: 'Reload page' }))
      expect(reloaded).toBe(1)
    } finally {
      restore()
    }
  })

  it('resets automatically when resetKey changes (e.g. route change)', async () => {
    const restore = silenceError()
    const user = userEvent.setup()

    const Harness: FC = () => {
      const [key, setKey] = useState('/broken')
      return (
        <>
          <button
            type="button"
            onClick={() => setKey('/healthy')}
          >
            Switch
          </button>
          <ErrorBoundary resetKey={key}>
            <Boom
              fail={key === '/broken'}
              label="Healthy page"
            />
          </ErrorBoundary>
        </>
      )
    }

    try {
      render(<Harness />)
      expect(screen.getByRole('alert')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Switch' }))
      expect(screen.getByText('Healthy page')).toBeInTheDocument()
    } finally {
      restore()
    }
  })
})

describe('RouteErrorBoundary', () => {
  it('resets when navigating to another route', async () => {
    const restore = silenceError()
    const user = userEvent.setup()

    try {
      render(
        <MemoryRouter initialEntries={['/broken']}>
          <nav>
            <Link to="/ok">Go ok</Link>
          </nav>
          <RouteErrorBoundary>
            <Routes>
              <Route
                path="/broken"
                element={<Boom fail={true} />}
              />
              <Route
                path="/ok"
                element={<p>Safe route</p>}
              />
            </Routes>
          </RouteErrorBoundary>
        </MemoryRouter>
      )

      expect(screen.getByRole('alert')).toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: 'Go ok' }))
      expect(screen.getByText('Safe route')).toBeInTheDocument()
    } finally {
      restore()
    }
  })
})

describe('PanelBoundary', () => {
  it('isolates a failing lazy panel with a compact inline retry', async () => {
    const restore = silenceError()
    const user = userEvent.setup()
    let fail = true

    const LazyPanel = lazy(() =>
      Promise.resolve({
        default: () => (
          <Boom
            fail={fail}
            label="Panel ready"
          />
        )
      })
    )

    try {
      render(
        <div>
          <p>Surrounding page stays intact</p>
          <PanelBoundary>
            <LazyPanel />
          </PanelBoundary>
        </div>
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'This section could not load.'
      )
      expect(
        screen.getByText('Surrounding page stays intact')
      ).toBeInTheDocument()

      fail = false
      await user.click(screen.getByRole('button', { name: 'Try again' }))
      expect(await screen.findByText('Panel ready')).toBeInTheDocument()
    } finally {
      restore()
    }
  })
})

describe('RouteFallback', () => {
  it('renders an accessible main loading status region', async () => {
    const { container } = render(<RouteFallback />)
    const main = screen.getByRole('main')
    const status = screen.getByRole('status')
    expect(main).toContainElement(status)
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status).toHaveTextContent('Loading…')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('RouteFocus', () => {
  it('does not steal focus on initial mount and focuses main on route change', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/one']}>
        <RouteFocus />
        <Link to="/two">Next page</Link>
        <Routes>
          <Route
            path="/one"
            element={
              <PageMain>
                <h1>Page one</h1>
              </PageMain>
            }
          />
          <Route
            path="/two"
            element={
              <PageMain>
                <h1>Page two</h1>
              </PageMain>
            }
          />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByRole('main')).not.toHaveFocus()
    await user.click(screen.getByRole('link', { name: 'Next page' }))
    expect(
      screen.getByRole('heading', { name: 'Page two' })
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
