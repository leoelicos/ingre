import { useState } from 'react'
import { useFlag } from '../../utils/flags/useFlag'
import {
  hasAnalyticsConsent,
  setAnalyticsConsent
} from '../../utils/analytics/consent'

type Choice = 'yes' | 'no' | 'unset'

const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-control border border-border bg-bg px-3 font-semibold text-text focus-visible:focus-ring'

const readChoice = (): Choice => {
  if (hasAnalyticsConsent()) return 'yes'
  return localStorage.getItem('ingre.analytics.consent.declined') === 'true'
    ? 'no'
    : 'unset'
}

/**
 * D.6: asks whether anonymous usage events may be sent. Shown only with ?flags=analytics.
 * English only for now; the wording is the owner's to approve.
 */
const AnalyticsConsent = () => {
  const enabled = useFlag('analytics')
  const [choice, setChoice] = useState<Choice>(readChoice)
  if (!enabled) return null

  const choose = (next: Choice) => {
    setAnalyticsConsent(next === 'yes')
    try {
      if (next === 'no')
        localStorage.setItem('ingre.analytics.consent.declined', 'true')
      else localStorage.removeItem('ingre.analytics.consent.declined')
    } catch {
      /* private mode */
    }
    setChoice(next)
  }

  return (
    <section
      aria-label="Anonymous usage sharing"
      className="fixed bottom-16 left-2 right-2 z-50 flex flex-col gap-2 rounded-card border border-border bg-surface p-3 text-sm text-text shadow-card"
    >
      {choice === 'unset' && (
        <>
          <p className="m-0">
            Share anonymous usage (which recipes are viewed and added, no names
            or search text) to help improve ingré?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={BUTTON}
              onClick={() => choose('yes')}
            >
              Share
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => choose('no')}
            >
              No thanks
            </button>
          </div>
        </>
      )}
      {choice === 'yes' && (
        <>
          <p className="m-0">You share anonymous usage.</p>
          <div>
            <button
              type="button"
              className={BUTTON}
              onClick={() => choose('no')}
            >
              Stop sharing
            </button>
          </div>
        </>
      )}
      {choice === 'no' && (
        <>
          <p className="m-0">You do not share usage.</p>
          <div>
            <button
              type="button"
              className={BUTTON}
              onClick={() => setChoice('unset')}
            >
              Change
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export default AnalyticsConsent
