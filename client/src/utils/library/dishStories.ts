/*
 * Dish stories: the seven catalogue fields of catalogue/recipe_library/recipes.json
 * (who, what, where, how, why, when, disambiguation), for the recipe view.
 *
 * They are not in the JS bundle. scripts/build-dish-stories.mjs writes them as shards in
 * client/public/dishStories/, one per first character of the catalogue id, and a shard is
 * fetched only when a recipe or dish that may have a story is opened.
 */

export const STORY_FIELDS = [
  'who',
  'what',
  'where',
  'how',
  'why',
  'when',
  'disambiguation'
] as const

export type StoryField = (typeof STORY_FIELDS)[number]

/** The fields a catalogue record has text for. Missing and empty fields are left out. */
export type DishStory = Partial<Record<StoryField, string>>

export interface StoryEntry {
  readonly field: StoryField
  readonly text: string
}

/**
 * Cookable library recipes (client/src/data/recipes.json) whose name is a catalogue dish,
 * mapped to that dish's catalogue id. Only exact name matches (ignoring case and a trailing
 * bracketed local name) are listed, so a recipe never borrows another dish's story.
 */
export const COOKABLE_CATALOGUE_IDS: Readonly<Record<string, string>> = {
  'spaghetti-bolognese': 'spag-bol',
  'butter-chicken': 'butter-chicken',
  'shaking-beef': 'shaking-beef',
  shakshuka: 'shakshouka'
}

/** The catalogue id whose story a cookable recipe shows, or null when it has none. */
export const catalogueIdForRecipe = (recipeId: string): string | null =>
  Object.prototype.hasOwnProperty.call(COOKABLE_CATALOGUE_IDS, recipeId)
    ? (COOKABLE_CATALOGUE_IDS[recipeId] as string)
    : null

/** The shard file holding a catalogue id's story. */
export const storyShardUrl = (catalogueId: string): string =>
  '/dishStories/' + catalogueId.slice(0, 1).toLowerCase() + '.json'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Keeps only the seven fields, and only when they hold text. */
export const parseStory = (value: unknown): DishStory | null => {
  if (!isRecord(value)) return null
  const story: DishStory = {}
  for (const field of STORY_FIELDS) {
    const text = value[field]
    if (typeof text === 'string' && text.trim() !== '')
      story[field] = text.trim()
  }
  return Object.keys(story).length === 0 ? null : story
}

/** The fields present, in catalogue order. */
export const storyEntries = (story: DishStory | null): StoryEntry[] =>
  story === null
    ? []
    : STORY_FIELDS.flatMap((field) => {
        const text = story[field]
        return text === undefined ? [] : [{ field, text }]
      })

const shards = new Map<string, Promise<Record<string, unknown>>>()

export const clearStoryCache = (): void => {
  shards.clear()
}

const loadShard = (url: string): Promise<Record<string, unknown>> => {
  const cached = shards.get(url)
  if (cached) return cached
  const pending = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error('dish stories')
      return response.json() as Promise<unknown>
    })
    .then((body) => (isRecord(body) ? body : {}))
  shards.set(url, pending)
  /* a failed load is not kept, so the next open can try again */
  pending.catch(() => {
    if (shards.get(url) === pending) shards.delete(url)
  })
  return pending
}

/** The story for a catalogue id, or null when the record has none or cannot be loaded. */
export const loadDishStory = async (
  catalogueId: string
): Promise<DishStory | null> => {
  if (!/^[a-z0-9]/i.test(catalogueId)) return null
  try {
    const shard = await loadShard(storyShardUrl(catalogueId))
    return Object.prototype.hasOwnProperty.call(shard, catalogueId)
      ? parseStory(shard[catalogueId])
      : null
  } catch {
    return null
  }
}
