import { useEffect, useState, useSyncExternalStore } from 'react'
import type { FC } from 'react'
import { translate } from '../i18n'
import { useFlag } from '../utils/flags/useFlag'
import {
  COLD_START_DELAY_MS,
  pendingCount,
  subscribePending
} from '../utils/coldStart/coldStart'

/**
 * B.1: while a GraphQL request has been waiting longer than COLD_START_DELAY_MS,
 * shows a status message that the free-tier server may be waking up. It sits just under
 * the sticky header, across the screen, so the bottom-right floating buttons and the
 * voice commands control never cover it.
 * Behind the `coldstart` flag (turned on in Settings).
 */
export const ColdStartNotice: FC = () => {
  const enabled = useFlag('coldstart')
  const pending = useSyncExternalStore(subscribePending, pendingCount)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!enabled || pending === 0) {
      setSlow(false)
      return undefined
    }
    const timer = setTimeout(() => setSlow(true), COLD_START_DELAY_MS)
    return () => clearTimeout(timer)
  }, [enabled, pending])

  if (!enabled || !slow || pending === 0) return null
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(var(--safe-top)+4.75rem)] z-50 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-card px-4 py-2 text-center shadow-lg"
      style={{
        background: 'var(--color-surface)',
        color: 'var(--color-text-strong)'
      }}
    >
      <span
        aria-hidden="true"
        data-testid="cold-start-spinner"
        className="inline-block h-4 w-4 shrink-0 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
      />
      <span>{translate('coldStart.waking')}</span>
    </div>
  )
}
