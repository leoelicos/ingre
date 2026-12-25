import { useSyncExternalStore } from 'react'
import { useFlag } from '../../utils/flags/useFlag'
import {
  readConsentChoice,
  saveConsentChoice,
  subscribeConsent
} from '../../utils/analytics/consent'

const BUTTON =
  'min-h-[44px] rounded-control border border-border bg-bg px-3 text-text focus-visible:focus-ring'

/**
 * D.6: asks whether anonymous usage events may be sent. Shown only with the analytics flag,
 * and only until the person chooses. Once they have chosen, it disappears for good, so it
 * never covers the floating add button; the choice can be changed later on the Profile page.
 * English only for now; the wording is the owner's to approve.
 */
const AnalyticsConsent = () => {
  const enabled = useFlag('analytics')
  const choice = useSyncExternalStore(subscribeConsent, readConsentChoice)
  if (!enabled || choice !== 'unset') return null

  return (
    <section
      aria-label="Anonymous usage sharing"
      className="fixed bottom-16 left-2 right-2 z-50 flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-3 text-sm text-text shadow-card"
    >
      <p className="m-0 w-full">
        Share anonymous usage (which recipes are viewed and added, no names or
        search text) to help improve ingré?
      </p>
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
    </section>
  )
}

export default AnalyticsConsent
