/*
 * D.6: the anonymous usage sharing choice, moved here from the floating prompt, which now
 * disappears once the person has chosen. Behind the 'analytics' flag, like the prompt.
 * English only for now, like the prompt; the wording is the owner's to approve.
 */
import type { FC } from 'react'
import { useSyncExternalStore } from 'react'
import { Button } from 'react-aria-components'
import { useFlag } from '../../utils/flags/useFlag'
import {
  readConsentChoice,
  saveConsentChoice,
  subscribeConsent
} from '../../utils/analytics/consent'

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const HEADING = 'm-0 text-xl font-semibold text-text'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'

export const AnalyticsSharingSection: FC = () => {
  const enabled = useFlag('analytics')
  const choice = useSyncExternalStore(subscribeConsent, readConsentChoice)
  if (!enabled) return null
  const sharing = choice === 'yes'
  return (
    <section
      aria-labelledby="profile-analytics"
      className={CARD}
    >
      <h2
        id="profile-analytics"
        className={HEADING}
      >
        Anonymous usage sharing
      </h2>
      <p className="m-0 text-text">
        {sharing ? 'You share anonymous usage.' : 'You do not share usage.'}
      </p>
      <div>
        <Button
          onPress={() => saveConsentChoice(sharing ? 'no' : 'yes')}
          className={BUTTON}
        >
          {sharing ? 'Stop sharing' : 'Share anonymous usage'}
        </Button>
      </div>
    </section>
  )
}
