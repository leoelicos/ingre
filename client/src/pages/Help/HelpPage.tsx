import type { FC } from 'react'
import { useEffect } from 'react'
import { PageMain } from '../../components/SkipLink'
import { useT } from '../../i18n'
import { changeTitle } from '../../utils/changeTitle'

/**
 * D.14: the /help page, only with the `help` flag. The FAQ wording is not decided yet, so the page
 * has no questions; the existing FaqAccordion can list them once they are written.
 */
export const HelpPage: FC = () => {
  const t = useT()
  useEffect(() => changeTitle(t('help.title')), [t])
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-6 px-gutter pb-8 pt-4">
      <div className="flex flex-col gap-3">
        <h1 className="m-0 text-xl font-semibold text-text">
          {t('help.title')}
        </h1>
        <p className="m-0 text-text-secondary">{t('help.empty')}</p>
      </div>
    </PageMain>
  )
}
