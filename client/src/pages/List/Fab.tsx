import { useT } from '../../i18n'
import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { Button } from 'react-aria-components'
import { MOTION } from '../../components/Collapse'
import { PRESS, useMicro } from '../../utils/motion/micro'

/** What the FAB adds (#192): a recipe near the top, a pantry item once in Ingredients. */
export type FabMode = 'recipe' | 'pantry'

/**
 * The band the Ingredients section is watched in: the top tenth of the screen. The section
 * counts as in view once it reaches the top, its pinned header there; from 576px Recipes
 * and Ingredients start side by side, so "anywhere on screen" would be true from the start.
 */
export const FAB_ROOT_MARGIN = '0px 0px -90% 0px'

/** Scroll distance (px) after which the extended FAB morphs into a compact 56x56 circle. */
export const FAB_COLLAPSE_SCROLL = 60

export const fabMode = (
  entry: Pick<IntersectionObserverEntry, 'isIntersecting'>
): FabMode => (entry.isIntersecting ? 'pantry' : 'recipe')

/**
 * The FAB's mode, from an IntersectionObserver on the section with this id (no scroll
 * listener). "+ Recipe" until the observer says otherwise, and where there is none.
 */
export const useFabMode = (id: string): FabMode => {
  const [mode, setMode] = useState<FabMode>('recipe')
  useEffect(() => {
    const target = document.getElementById(id)
    if (typeof IntersectionObserver === 'undefined' || target === null) return
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => setMode(fabMode(entry))),
      { rootMargin: FAB_ROOT_MARGIN }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [id])
  return mode
}

/** True once the page has scrolled past the threshold, collapsing the extended pill to a circle. */
export const useFabCollapsed = (threshold = FAB_COLLAPSE_SCROLL): boolean => {
  const [collapsed, setCollapsed] = useState(() => window.scrollY > threshold)
  useEffect(() => {
    const onScroll = () => setCollapsed(window.scrollY > threshold)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold])
  return collapsed
}

export const FAB_ID = 'fab'

/** In the bottom-right area (#210), which keeps it above the bottom bar and the home indicator. */
const FAB_BASE =
  'inline-flex h-14 min-h-[56px] items-center justify-center rounded-pill bg-primary text-lg font-bold text-on-primary shadow-raised data-[pressed]:shadow-pressed data-[focus-visible]:focus-ring motion-safe:transition-[width,padding,gap] motion-safe:duration-200 motion-safe:ease-out'

const FAB_EXTENDED = 'gap-2 px-5'
const FAB_COMPACT = 'w-14 gap-0 px-0'

/**
 * The FAB (#192): "+ Recipe" opens Explore, "+ Pantry Item" opens Extra. Its accessible
 * name says what it adds; at scroll 0 it is an extended pill, collapsing past 60px into
 * a compact 56x56 circular "+" button so row chevrons remain unobstructed.
 */
export const Fab: FC<{ mode: FabMode; onPress: (mode: FabMode) => void }> = ({
  mode,
  onPress
}) => {
  const micro = useMicro()
  const t = useT()
  const collapsed = useFabCollapsed()
  const style = `${FAB_BASE} ${collapsed ? FAB_COMPACT : FAB_EXTENDED}`
  return (
    <Button
      id={FAB_ID}
      data-mode={mode}
      data-collapsed={collapsed ? 'true' : 'false'}
      aria-haspopup="dialog"
      aria-label={t(mode === 'pantry' ? 'fab.pantryLabel' : 'fab.recipeLabel')}
      onPress={() => onPress(mode)}
      className={micro ? style + ' ' + PRESS : style}
    >
      <span
        aria-hidden="true"
        className={`inline-block text-2xl leading-none transition-transform ${MOTION} ${
          mode === 'pantry' ? 'rotate-90' : ''
        }`}
      >
        +
      </span>
      <span
        key={mode}
        aria-hidden="true"
        className={`overflow-hidden whitespace-nowrap motion-safe:transition-[max-width,opacity] motion-safe:duration-200 ${
          collapsed
            ? 'max-w-0 opacity-0'
            : 'max-w-[12rem] opacity-100 motion-safe:animate-label-in'
        }`}
      >
        {t(mode === 'pantry' ? 'fab.pantry' : 'fab.recipe')}
      </span>
    </Button>
  )
}
