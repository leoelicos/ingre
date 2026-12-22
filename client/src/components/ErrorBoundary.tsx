import {
  Component,
  Suspense,
  useEffect,
  useRef,
  type FC,
  type ReactNode
} from 'react'
import { useLocation } from 'react-router-dom'
import { translate, useT } from '../i18n'
import { focusMain, PageMain } from './SkipLink'

export type Reloader = { reload: () => void }

type ErrorBoundaryProps = {
  children: ReactNode
  resetKey?: string
  fallback?: (reset: () => void) => ReactNode
  reloader?: Reloader
}

type ErrorBoundaryState = {
  hasError: boolean
}

const ACTION_BTN =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-border bg-surface px-4 text-sm font-semibold text-text focus-visible:focus-ring'
const PRIMARY_BTN =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-on-primary focus-visible:focus-ring'

/**
 * Catches lazy chunk-load failures and render errors so a stale deployment or
 * offline route never leaves a blank screen. Keyboard-accessible Try again and
 * Reload page actions let the user recover immediately.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  private reset = (): void => {
    this.setState({ hasError: false })
  }

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback) return this.props.fallback(this.reset)
    const reloader = this.props.reloader ?? window.location
    return (
      <PageMain className="ingre-page py-8">
        <div
          role="alert"
          className="mx-auto flex max-w-md flex-col gap-4 rounded-card border border-border bg-surface p-6 shadow-card"
        >
          <h1 className="m-0 text-lg font-bold text-text">
            {translate('resilience.title')}
          </h1>
          <p className="m-0 text-sm text-text-secondary">
            {translate('resilience.body')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.reset}
              className={PRIMARY_BTN}
            >
              {translate('resilience.retry')}
            </button>
            <button
              type="button"
              onClick={() => reloader.reload()}
              className={ACTION_BTN}
            >
              {translate('resilience.reload')}
            </button>
          </div>
        </div>
      </PageMain>
    )
  }
}

/** Route-level boundary that resets automatically when the user navigates away. */
export const RouteErrorBoundary: FC<{ children: ReactNode }> = ({
  children
}) => {
  const { pathname } = useLocation()
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>
}

const inlinePanelFallback = (reset: () => void): ReactNode => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface p-3 text-sm text-text"
  >
    <span>{translate('resilience.panelBody')}</span>
    <button
      type="button"
      onClick={reset}
      className={ACTION_BTN}
    >
      {translate('resilience.retry')}
    </button>
  </div>
)

/** Isolates a lazy-loaded flagged panel or widget so a chunk failure cannot crash the page. */
export const PanelBoundary: FC<{ children: ReactNode }> = ({ children }) => (
  <ErrorBoundary fallback={inlinePanelFallback}>
    <Suspense fallback={null}>{children}</Suspense>
  </ErrorBoundary>
)

/** Accessible loading fallback for lazy routes, keeping the main landmark present while chunks load. */
export const RouteFallback: FC = () => {
  const t = useT()
  return (
    <PageMain className="ingre-page py-8">
      <div
        role="status"
        aria-busy="true"
        className="text-sm text-text-secondary"
      >
        {t('resilience.loading')}
      </div>
    </PageMain>
  )
}

/** Moves focus to the main landmark on client-side route changes without stealing initial focus. */
export const RouteFocus: FC = () => {
  const { pathname } = useLocation()
  const prev = useRef(pathname)
  useEffect(() => {
    if (prev.current !== pathname) {
      prev.current = pathname
      focusMain(document)
    }
  }, [pathname])
  return null
}
