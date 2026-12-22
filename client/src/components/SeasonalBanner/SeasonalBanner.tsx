import type { FC } from 'react'
import { useFlag } from '../../utils/flags/useFlag'
import {
  CAMPAIGNS,
  type Campaign,
  activeCampaign,
  showSeasonalBanner
} from '../../utils/seasonal/seasonal'

/**
 * D.18: a seasonal banner, only with the `seasonal` flag and inside a campaign's date range.
 * Campaigns have no content yet, so the banner shows only its campaign id as a marker for tests;
 * the banner content is the owner's to decide.
 */
export const SeasonalBanner: FC<{
  now?: Date
  campaigns?: readonly Campaign[]
}> = ({ now = new Date(), campaigns = CAMPAIGNS }) => {
  const flagOn = useFlag('seasonal')
  if (!showSeasonalBanner(flagOn, campaigns, now)) return null
  const campaign = activeCampaign(campaigns, now)
  return (
    <aside
      aria-label={campaign?.id}
      data-testid="seasonal-banner"
      data-campaign={campaign?.id}
    />
  )
}
