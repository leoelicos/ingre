import { useState } from 'react'
import { useFlag } from '../../utils/flags/useFlag'
import {
  hasAnalyticsConsent,
  setAnalyticsConsent
} from '../../utils/analytics/consent'

type Choice = 'yes' | 'no' | 'unset'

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
      className="fixed bottom-16 left-2 right-2 z-50 rounded border bg-white p-3 text-sm shadow"
    >
      {choice === 'unset' && (
        <>
          <p>
            Share anonymous usage (which recipes are viewed and added, no names
            or search text) to help improve ingré?
          </p>
          <button
            type="button"
            onClick={() => choose('yes')}
          >
            Share
          </button>
          <button
            type="button"
            onClick={() => choose('no')}
          >
            No thanks
          </button>
        </>
      )}
      {choice === 'yes' && (
        <>
          <p>You share anonymous usage.</p>
          <button
            type="button"
            onClick={() => choose('no')}
          >
            Stop sharing
          </button>
        </>
      )}
      {choice === 'no' && (
        <>
          <p>You do not share usage.</p>
          <button
            type="button"
            onClick={() => setChoice('unset')}
          >
            Change
          </button>
        </>
      )}
    </section>
  )
}

export default AnalyticsConsent
