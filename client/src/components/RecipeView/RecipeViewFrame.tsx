import type { FC, ReactNode } from 'react'
import { lazy, Suspense, useState } from 'react'
import { useT } from '../../i18n'
import { catalogueIdForRecipe } from '../../utils/library/dishStories'

/* Loaded the first time a recipe's details open, so the entry bundle does not carry it. */
const DishStorySection = lazy(() =>
  import('./DishStorySection').then((mod) => ({
    default: mod.DishStorySection
  }))
)
const FullScreenRecipeModal = lazy(() =>
  import('./FullScreenRecipeModal').then((mod) => ({
    default: mod.FullScreenRecipeModal
  }))
)

const OPEN_BUTTON =
  'inline-flex min-h-12 items-center gap-2 self-start rounded-control border border-border bg-surface px-4 font-semibold text-text focus-visible:focus-ring'

/**
 * An opened recipe's details, plus the full-screen opener and the catalogue story. The details
 * stay inline as before (Explore's "See recipe" still expands in place); the full-screen
 * view shows the same details, with the same actions, and the story.
 *
 * While the full-screen view is open the inline copy is not rendered, so ids and labels
 * inside the details are never on the page twice.
 */
export const RecipeViewFrame: FC<{
  recipeId: string
  title: string
  children: ReactNode
}> = ({ recipeId, title, children }) => {
  const t = useT()
  const [open, setOpen] = useState(false)
  const catalogueId = catalogueIdForRecipe(recipeId)
  const body = (
    <>
      {children}
      {catalogueId !== null && (
        <Suspense fallback={null}>
          <DishStorySection catalogueId={catalogueId} />
        </Suspense>
      )}
    </>
  )
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t('recipeView.openFullScreenLabel', { title })}
        onClick={() => setOpen(true)}
        className={OPEN_BUTTON}
      >
        <span aria-hidden="true">⤢</span>
        {t('recipeView.openFullScreenLabel', { title })}
      </button>
      {!open && body}
      {open && (
        <Suspense fallback={null}>
          <FullScreenRecipeModal
            title={title}
            isOpen={open}
            onClose={() => setOpen(false)}
          >
            {body}
          </FullScreenRecipeModal>
        </Suspense>
      )}
    </>
  )
}
