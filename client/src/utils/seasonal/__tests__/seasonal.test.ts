/*
 * D.18: a seasonal banner shown only when the `seasonal` flag is on and today is inside a campaign's
 * date range. No campaign or banner copy is defined, because those are the owner's decisions, so the
 * campaign list is empty and the banner never shows.
 */
import {
  CAMPAIGNS,
  activeCampaign,
  showSeasonalBanner,
  type Campaign
} from '../seasonal'

const summer: Campaign = {
  id: 'test-campaign',
  from: '2026-12-01',
  to: '2026-12-31'
}

describe('seasonal campaigns (D.18)', () => {
  it('has no campaigns defined yet', () => {
    expect(CAMPAIGNS).toEqual([])
  })

  it('finds a campaign on its first and last day, inclusive', () => {
    expect(activeCampaign([summer], new Date(2026, 11, 1, 0, 0))).toBe(summer)
    expect(activeCampaign([summer], new Date(2026, 11, 31, 23, 59))).toBe(
      summer
    )
  })

  it('finds nothing before or after the range', () => {
    expect(activeCampaign([summer], new Date(2026, 10, 30, 23, 59))).toBeNull()
    expect(activeCampaign([summer], new Date(2027, 0, 1, 0, 0))).toBeNull()
  })

  it('ignores a campaign whose dates are not valid YYYY-MM-DD', () => {
    const bad: Campaign = { id: 'bad', from: 'soon', to: '2026-12-31' }
    expect(activeCampaign([bad], new Date(2026, 11, 10))).toBeNull()
  })

  it('shows the banner only with the flag on and a campaign active', () => {
    const inside = new Date(2026, 11, 10)
    expect(showSeasonalBanner(true, [summer], inside)).toBe(true)
    expect(showSeasonalBanner(false, [summer], inside)).toBe(false)
    expect(showSeasonalBanner(true, [summer], new Date(2027, 0, 10))).toBe(
      false
    )
  })

  it('never shows the banner while no campaign is defined', () => {
    expect(showSeasonalBanner(true, CAMPAIGNS, new Date(2026, 11, 10))).toBe(
      false
    )
  })
})
