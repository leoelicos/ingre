/*
 * A.4: the recipe on a page, from its schema.org Recipe data (JSON-LD), which recipe sites
 * publish for search engines. Structured extraction only: no scraping of the visible text,
 * no paid service, no model. A page without that data has no importable recipe.
 */
import { parseIngredientLine, type DraftIngredient } from './ingredientLine'

/** The most ingredient lines and steps a draft keeps, and the longest text of one. */
export const MAX_IMPORT_LINES = 100
const MAX_TEXT = 500

export interface ImportDraftData {
  readonly name: string
  readonly portions: number
  readonly sourceUrl: string
  readonly ingredients: DraftIngredient[]
  readonly steps: string[]
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
}

/** Plain text from a string that may hold tags and entities, capped. */
const cleanText = (value: string): string =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
      if (code.startsWith('#x') || code.startsWith('#X')) {
        const cp = parseInt(code.slice(2), 16)
        return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match
      }
      if (code.startsWith('#')) {
        const cp = Number(code.slice(1))
        return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff
          ? String.fromCodePoint(cp)
          : match
      }
      return ENTITIES[code.toLowerCase()] ?? match
    })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isRecipeType = (type: unknown): boolean =>
  type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))

/** Recipe nodes in a JSON-LD document: a node, a list of nodes, or an @graph. */
const recipeNodes = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(recipeNodes)
  if (!isRecord(value)) return []
  return isRecipeType(value['@type'])
    ? [value]
    : recipeNodes(value['@graph'] ?? [])
}

const strings = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : Array.isArray(value)
      ? value.flatMap(strings)
      : []

/** Steps from a string (one per line), a list, a HowToStep or a HowToSection. */
const stepsOf = (value: unknown): string[] => {
  if (typeof value === 'string') return value.split(/\r?\n/)
  if (Array.isArray(value)) return value.flatMap(stepsOf)
  if (!isRecord(value)) return []
  return value['itemListElement'] !== undefined
    ? stepsOf(value['itemListElement'])
    : stepsOf(value['text'] ?? value['name'])
}

/** "4", ["4", "4 servings"], 4 -> 4; two when nothing says. */
const portionsOf = (value: unknown): number => {
  const first = Array.isArray(value) ? value[0] : value
  const portions = Number(/\d+/.exec(String(first))?.[0])
  return portions >= 1 && portions <= 100 ? portions : 2
}

const draftOf = (
  node: Record<string, unknown>,
  sourceUrl: string
): ImportDraftData | null => {
  const name = cleanText(strings(node['name'])[0] ?? '')
  const ingredients = strings(node['recipeIngredient'])
    .map((line) => parseIngredientLine(cleanText(line)))
    .flatMap((entry) => (entry === null ? [] : [entry]))
    .slice(0, MAX_IMPORT_LINES)
  if (name === '' || ingredients.length === 0) return null
  return {
    name,
    portions: portionsOf(node['recipeYield']),
    sourceUrl,
    ingredients,
    steps: stepsOf(node['recipeInstructions'])
      .map(cleanText)
      .filter((step) => step !== '')
      .slice(0, MAX_IMPORT_LINES)
  }
}

const LD_JSON =
  /<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** The first complete recipe in a page's JSON-LD, as a draft; null when there is none. */
export const extractRecipe = (
  html: string,
  sourceUrl: string
): ImportDraftData | null => {
  for (const [, json = ''] of html.matchAll(LD_JSON))
    for (const node of recipeNodes(parseJson(json))) {
      const draft = draftOf(node, sourceUrl)
      if (draft !== null) return draft
    }
  return null
}
