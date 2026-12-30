import type { FC, ReactNode } from 'react'
import { catalogueIdForRecipe } from '../../utils/library/dishStories'

import { DishStorySection } from './DishStorySection'
import { FullScreenRecipeModal } from './FullScreenRecipeModal'

/**
 * A recipe's full-screen view: its details (with every action) and, when the recipe is a
 * catalogue dish, the "About this dish" story. Recipes no longer expand inline; the row's
 * "See recipe" / details button opens this directly.
 */
export const RecipeFullScreen: FC<{
  recipeId: string
  title: string
  isOpen: boolean
  onClose: () => void
  children: ReactNode
}> = ({ recipeId, title, isOpen, onClose, children }) => {
  const catalogueId = catalogueIdForRecipe(recipeId)
  return (
    <FullScreenRecipeModal
      title={title}
      isOpen={isOpen}
      onClose={onClose}
    >
      {children}
      {catalogueId !== null && <DishStorySection catalogueId={catalogueId} />}
    </FullScreenRecipeModal>
  )
}
