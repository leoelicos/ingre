import type { FC } from 'react'
import { useEffect, useId, useState } from 'react'
import { useT } from '../../i18n'
import type {
  DishStory as Story,
  StoryField
} from '../../utils/library/dishStories'
import type { Translate } from '../../i18n'
import { loadDishStory, storyEntries } from '../../utils/library/dishStories'

/** Loads a catalogue story once a view needs it; null until loaded or when there is none. */
export const useDishStory = (catalogueId: string | null): Story | null => {
  const [loaded, setLoaded] = useState<{
    id: string
    story: Story | null
  } | null>(null)
  useEffect(() => {
    if (catalogueId === null) return undefined
    let live = true
    loadDishStory(catalogueId).then((story) => {
      if (live) setLoaded({ id: catalogueId, story })
    })
    return () => {
      live = false
    }
  }, [catalogueId])
  return loaded !== null && loaded.id === catalogueId ? loaded.story : null
}

/** Label for each of the seven fields, written out so the locale check sees each key. */
const fieldLabel = (t: Translate, field: StoryField): string => {
  switch (field) {
    case 'who':
      return t('recipeView.who')
    case 'what':
      return t('recipeView.what')
    case 'where':
      return t('recipeView.where')
    case 'how':
      return t('recipeView.how')
    case 'why':
      return t('recipeView.why')
    case 'when':
      return t('recipeView.when')
    case 'disambiguation':
      return t('recipeView.disambiguation')
  }
}

/**
 * "About this dish": whichever of the seven catalogue fields (who, what, where, how, why,
 * when, disambiguation) the record has text for, as a scannable list. Nothing at all when
 * the recipe has no catalogue record or the record has none of the fields.
 */
export const DishStorySection: FC<{ catalogueId: string | null }> = ({
  catalogueId
}) => {
  const t = useT()
  const headingId = useId()
  const entries = storyEntries(useDishStory(catalogueId))
  if (entries.length === 0) return null
  return (
    <section
      aria-labelledby={headingId}
      data-testid="dish-story"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 text-text"
    >
      <h2
        id={headingId}
        className="m-0 text-lg font-semibold text-text"
      >
        {t('recipeView.about')}
      </h2>
      <dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {entries.map(({ field, text }) => (
          <div
            key={field}
            data-story-field={field}
            className={
              'flex min-w-0 flex-col gap-1 rounded-control bg-bg px-3 py-2 ' +
              (field === 'what' || field === 'disambiguation'
                ? 'sm:col-span-2'
                : '')
            }
          >
            <dt className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
              {fieldLabel(t, field)}
            </dt>
            <dd className="m-0 min-w-0 max-w-full whitespace-pre-wrap break-words text-text [overflow-wrap:anywhere] [word-break:break-word]">
              {text}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
