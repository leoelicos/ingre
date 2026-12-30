/*
 * D.6: the anonymous usage sharing choice, styled as a compact single-line footer strip.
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

const STRIP =
  'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-hairline py-2 font-sans text-xs text-text-secondary'
const LINK_BUTTON =
  'inline-flex min-h-[44px] items-center rounded-control bg-transparent px-1 font-sans text-xs font-medium text-text-secondary underline underline-offset-[3px] data-[focus-visible]:focus-ring'

export const AnalyticsSharingSection: FC = () => {
  const enabled = useFlag('analytics')
  const choice = useSyncExternalStore(subscribeConsent, readConsentChoice)
  if (!enabled) return null
  const sharing = choice === 'yes'
  return (
    <section
      aria-labelledby="profile-analytics"
      className={STRIP}
    >
      <h2
        id="profile-analytics"
        className="sr-only"
      >
        Anonymous usage sharing
      </h2>
      <p className="m-0 text-text-secondary">
        {sharing ? 'You share anonymous usage.' : 'You do not share usage.'}
      </p>
      <Button
        onPress={() => saveConsentChoice(sharing ? 'no' : 'yes')}
        className={LINK_BUTTON}
      >
        {sharing ? 'Stop sharing' : 'Share anonymous usage'}
      </Button>
    </section>
  )
}
