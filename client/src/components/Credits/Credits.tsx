import type { FC } from 'react'
import { useT } from '../../i18n'

/** The repository, as `package.json` names it. */
export const GITHUB_URL = 'https://github.com/leoelicos/ingre'

/**
 * D.15: a small footer with a GitHub link and a "Made by" line, only with the `credits` flag.
 * The "Made by" line names nobody yet, and there are no testimonials: both are the owner's copy.
 */
export const Credits: FC = () => {
  const t = useT()
  return (
    <footer
      aria-label={t('credits.label')}
      className="mx-auto flex w-full max-w-layout flex-wrap items-center justify-center gap-3 px-gutter py-4 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] text-sm text-text-secondary"
    >
      <span>{t('credits.madeBy')}</span>
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[44px] items-center text-text underline focus-visible:focus-ring"
      >
        {t('credits.github')}
      </a>
    </footer>
  )
}
