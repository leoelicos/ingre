/*
 * Owner analytics (A.20), behind the `analytics` flag and only when signed in. It counts the
 * local event log on this device (#222): nothing is sent anywhere, and no paid analytics.
 */
import type { FC } from 'react'
import { Navigate } from 'react-router-dom'
import { useT } from '../../i18n'
import { PageMain } from '../../components/SkipLink'
import { NoMatch } from './NoMatch'
import { readEvents } from '../../utils/analytics/events'
import type { WindowCounts } from '../../utils/analytics/summary'
import { ownerSummary } from '../../utils/analytics/summary'
import { useAuthContext } from '../../utils/auth/AuthContext'
import { useFlag } from '../../utils/flags/useFlag'

const Row: FC<{ label: string; counts: WindowCounts }> = ({
  label,
  counts
}) => (
  <tr>
    <th
      scope="row"
      className="p-2 text-left font-semibold"
    >
      {label}
    </th>
    <td className="p-2 text-right">{counts.days7}</td>
    <td className="p-2 text-right">{counts.days30}</td>
  </tr>
)

export const OwnerAnalytics: FC = () => {
  const t = useT()
  const on = useFlag('analytics')
  const loggedIn = useAuthContext()[0].loggedIn
  if (!on)
    return (
      <PageMain>
        <NoMatch />
      </PageMain>
    )
  if (!loggedIn)
    return (
      <Navigate
        to="/login"
        replace
      />
    )
  const summary = ownerSummary(readEvents())
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-4 px-gutter py-6 text-text">
      <h1 className="m-0 text-2xl font-semibold">
        {t('ownerAnalytics.title')}
      </h1>
      <p className="m-0 text-sm text-text-secondary">
        {t('ownerAnalytics.local')}
      </p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th
              scope="col"
              className="p-2 text-left"
            >
              {t('ownerAnalytics.event')}
            </th>
            <th
              scope="col"
              className="p-2 text-right"
            >
              {t('ownerAnalytics.days7')}
            </th>
            <th
              scope="col"
              className="p-2 text-right"
            >
              {t('ownerAnalytics.days30')}
            </th>
          </tr>
        </thead>
        <tbody>
          <Row
            label={t('ownerAnalytics.listsCreated')}
            counts={summary.listsCreated}
          />
          <Row
            label={t('ownerAnalytics.recipesViewed')}
            counts={summary.recipesViewed}
          />
        </tbody>
      </table>
    </PageMain>
  )
}
