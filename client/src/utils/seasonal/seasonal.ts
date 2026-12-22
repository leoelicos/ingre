/**
 * D.18: seasonal campaigns, each active for a date range (local dates, both ends inclusive).
 * No campaign is defined yet: which seasons, dates and banner content are the owner's decisions.
 */
export interface Campaign {
  readonly id: string
  /** First day, YYYY-MM-DD, local time. */
  readonly from: string
  /** Last day, YYYY-MM-DD, local time. */
  readonly to: string
}

export const CAMPAIGNS: readonly Campaign[] = []

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** The local date as YYYY-MM-DD. */
const localDay = (date: Date): string =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')

/** The first campaign whose range contains the day, or null. */
export const activeCampaign = (
  campaigns: readonly Campaign[],
  now: Date
): Campaign | null => {
  const today = localDay(now)
  return (
    campaigns.find(
      (c) =>
        DAY.test(c.from) && DAY.test(c.to) && c.from <= today && today <= c.to
    ) ?? null
  )
}

/** The banner shows only when the flag is on and a campaign is active. */
export const showSeasonalBanner = (
  flagOn: boolean,
  campaigns: readonly Campaign[],
  now: Date
): boolean => flagOn && activeCampaign(campaigns, now) !== null
