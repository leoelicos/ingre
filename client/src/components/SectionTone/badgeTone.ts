import { sectionColours } from '../../utils/library/recipeLibrary'
import type { ShopSection } from '../../utils/shopping/sections'
import type { BadgeTone } from './tones'

/**
 * Tailwind classes per tone: desaturated low-opacity tonal fills with --ink-primary text,
 * no saturated neon outlines.
 */
export const TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
  produce: 'bg-badge-produce text-badge-produce-ink border-hairline',
  meat: 'bg-badge-meat text-badge-meat-ink border-hairline',
  dairy: 'bg-badge-dairy text-badge-dairy-ink border-hairline',
  fruit: 'bg-badge-fruit text-badge-fruit-ink border-hairline',
  seafood: 'bg-badge-seafood text-badge-seafood-ink border-hairline',
  deli: 'bg-badge-deli text-badge-deli-ink border-hairline',
  bakery: 'bg-badge-bakery text-badge-bakery-ink border-hairline',
  pantry: 'bg-badge-pantry text-badge-pantry-ink border-hairline',
  frozen: 'bg-badge-frozen text-badge-frozen-ink border-hairline',
  neutral: 'bg-badge-neutral text-badge-neutral-ink border-hairline'
}

/**
 * Aisle tag classes: desaturated tonal fill matching the active theme polarity and --ink-primary text.
 */
export const EDGE_TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
  produce: 'bg-badge-produce text-badge-produce-ink border-transparent',
  meat: 'bg-badge-meat text-badge-meat-ink border-transparent',
  dairy: 'bg-badge-dairy text-badge-dairy-ink border-transparent',
  fruit: 'bg-badge-fruit text-badge-fruit-ink border-transparent',
  seafood: 'bg-badge-seafood text-badge-seafood-ink border-transparent',
  deli: 'bg-badge-deli text-badge-deli-ink border-transparent',
  bakery: 'bg-badge-bakery text-badge-bakery-ink border-transparent',
  pantry: 'bg-badge-pantry text-badge-pantry-ink border-transparent',
  frozen: 'bg-badge-frozen text-badge-frozen-ink border-transparent',
  neutral: 'bg-badge-neutral text-badge-neutral-ink border-transparent'
}

/** Tone for a shop section, from the map in data/ingredients.json. */
export const sectionTone = (section: ShopSection): BadgeTone =>
  sectionColours[section]
