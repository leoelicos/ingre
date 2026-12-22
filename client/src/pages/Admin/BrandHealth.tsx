/*
 * D.20: brand health dashboard, behind the `brandhealth` flag. Shows key event counts
 * from the server's opt-in event log (D.6, PR #392). The server answers admins only.
 */
import { useEffect, useState, type FC } from 'react'
import { useT } from '../../i18n'
import { PageMain } from '../../components/SkipLink'
import { NoMatch } from './NoMatch'
import { useFlag } from '../../utils/flags/useFlag'
import {
  fetchBrandHealth,
  type BrandHealthResult
} from '../../utils/brandHealth/brandHealthApi'

type Load = () => Promise<BrandHealthResult>

const defaultLoad: Load = () => fetchBrandHealth()

export const BrandHealth: FC<{ load?: Load }> = ({ load = defaultLoad }) => {
  const t = useT()
  const on = useFlag('brandhealth')
  const [result, setResult] = useState<BrandHealthResult | null>(null)
  useEffect(() => {
    if (!on) return
    let live = true
    load().then((next) => {
      if (live) setResult(next)
    })
    return () => {
      live = false
    }
  }, [on, load])
  if (!on)
    return (
      <PageMain>
        <NoMatch />
      </PageMain>
    )
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-4 px-gutter py-6 text-text">
      <h1 className="m-0 text-2xl font-semibold">{t('brandHealth.title')}</h1>
      {result === null && (
        <p
          role="status"
          className="m-0"
        >
          {t('brandHealth.loading')}
        </p>
      )}
      {result?.status === 'unauthorized' && (
        <p
          role="alert"
          className="m-0"
        >
          {t('brandHealth.unauthorized')}
        </p>
      )}
      {result?.status === 'error' && (
        <p
          role="alert"
          className="m-0"
        >
          {t('brandHealth.error')}
        </p>
      )}
      {result?.status === 'ok' && (
        <>
          <p className="m-0 text-sm text-text-secondary">
            {t('brandHealth.note')}
          </p>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="p-2 text-left"
                >
                  {t('brandHealth.event')}
                </th>
                <th
                  scope="col"
                  className="p-2 text-right"
                >
                  {t('brandHealth.count')}
                </th>
              </tr>
            </thead>
            <tbody>
              {result.summary.events.map(({ name, count }) => (
                <tr key={name}>
                  <th
                    scope="row"
                    className="p-2 text-left font-semibold"
                  >
                    {name}
                  </th>
                  <td className="p-2 text-right">{count}</td>
                </tr>
              ))}
              <tr>
                <th
                  scope="row"
                  className="p-2 text-left font-semibold"
                >
                  {t('brandHealth.total')}
                </th>
                <td className="p-2 text-right">{result.summary.total}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </PageMain>
  )
}
