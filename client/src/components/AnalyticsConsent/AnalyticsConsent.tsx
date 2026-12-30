import { useSyncExternalStore } from 'react'
import { useFlag } from '../../utils/flags/useFlag'
import {
  readConsentChoice,
  saveConsentChoice,
  subscribeConsent
} from '../../utils/analytics/consent'

const BUTTON =
  'min-h-[44px] rounded-control bg-transparent px-2 font-sans text-xs font-medium text-text-secondary underline underline-offset-[3px] focus-visible:focus-ring'

/**
 * D.6: asks whether anonymous usage events may be sent. Shown only with the analytics flag,
 * and only until the person chooses.
 */
const AnalyticsConsent = () => {
  const enabled = useFlag('analytics')
  const choice = useSyncExternalStore(subscribeConsent, readConsentChoice)
  if (!enabled || choice !== 'unset') return null

  return (
    <section
      aria-label="Anonymous usage sharing"
      className="fixed bottom-16 left-0 right-0 z-50 border-t border-hairline bg-surface px-4 py-1.5 font-sans text-xs text-text-secondary"
    >
      <div className="mx-auto flex max-w-layout flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="m-0">
          Share anonymous usage (which recipes are viewed and added, no names or
          search text) to help improve ingré?
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={BUTTON}
            onClick={() => saveConsentChoice('yes')}
          >
            Share
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() => saveConsentChoice('no')}
          >
            No thanks
          </button>
        </div>
      </div>
    </section>
  )
}

export default AnalyticsConsent
