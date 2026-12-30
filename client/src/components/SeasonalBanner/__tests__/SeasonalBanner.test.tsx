import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { Ingre } from '../../../App'
import { SeasonalBanner } from '../SeasonalBanner'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import type { Campaign } from '../../../utils/seasonal/seasonal'
import { FIRST_RUN_KEY } from '../../../utils/firstRun/firstRun'

const open = (path: string) => {
  window.history.pushState({}, '', path)
  return render(<Ingre />)
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(FIRST_RUN_KEY, '"done"')
  window.history.pushState({}, '', '/')
})

describe('Seasonal banner in the app (D.18)', () => {
  it('is not shown by default', async () => {
    open('/')
    await screen.findByRole('main')
    expect(screen.queryByTestId('seasonal-banner')).toBeNull()
  })

  it('is not shown with ?flags=seasonal while no campaign is defined', async () => {
    localStorage.setItem('ingre.flags', '["seasonal"]')
    open('/')
    await screen.findByRole('main')
    expect(screen.queryByTestId('seasonal-banner')).toBeNull()
  })
})

const campaign: Campaign = {
  id: 'test-campaign',
  from: '2026-12-01',
  to: '2026-12-31'
}

describe('SeasonalBanner with a campaign (D.18)', () => {
  it('shows the active campaign when the flag is on', () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(['seasonal']))
    render(
      <SeasonalBanner
        campaigns={[campaign]}
        now={new Date(2026, 11, 10)}
      />
    )
    const banner = screen.getByRole('complementary', { name: 'test-campaign' })
    expect(banner).toHaveAttribute('data-campaign', 'test-campaign')
  })

  it('shows nothing outside the campaign dates', () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(['seasonal']))
    render(
      <SeasonalBanner
        campaigns={[campaign]}
        now={new Date(2027, 0, 10)}
      />
    )
    expect(screen.queryByTestId('seasonal-banner')).toBeNull()
  })

  it('shows nothing inside the dates while the flag is off', () => {
    render(
      <SeasonalBanner
        campaigns={[campaign]}
        now={new Date(2026, 11, 10)}
      />
    )
    expect(screen.queryByTestId('seasonal-banner')).toBeNull()
  })
})
