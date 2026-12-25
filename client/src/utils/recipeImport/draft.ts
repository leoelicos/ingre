/* A.4: the draft of an imported recipe, as the user edits it before saving. */
import type { ImportDraft } from '../../lib/apollo/graphQL/typedefs'
import type { RecipeInput } from '../../types/payloads'

/** One ingredient line while it is being edited: the numbers stay text until saved. */
export interface DraftRow {
  readonly key: number
  readonly name: string
  readonly quantity: string
  readonly measure: string
}

export interface EditableDraft {
  readonly name: string
  readonly portions: string
  readonly rows: readonly DraftRow[]
  /** shown for checking; saved into the recipe's instructions */
  readonly steps: readonly string[]
  readonly sourceUrl: string
}

/** What is wrong with a draft, as a translation key under importRecipe.problem. */
export type Problem = 'name' | 'portions' | 'ingredients' | 'quantity'

const MAX_PORTIONS = 100

/** An empty draft: the manual way in when a page cannot be imported. */
export const blankDraft = (): EditableDraft => ({
  name: '',
  portions: '2',
  rows: [{ key: 0, name: '', quantity: '1', measure: 'unit' }],
  steps: [],
  sourceUrl: ''
})

/** A server draft, ready to edit. */
export const fromImport = (draft: ImportDraft): EditableDraft => ({
  name: draft.name,
  portions: String(draft.portions),
  rows: draft.ingredients.map((row, key) => ({
    key,
    name: row.name,
    quantity: String(row.quantity),
    measure: row.measure
  })),
  steps: draft.steps,
  sourceUrl: draft.sourceUrl
})

/** A new empty row after the last. */
export const addRow = (draft: EditableDraft): EditableDraft => ({
  ...draft,
  rows: [
    ...draft.rows,
    {
      key: Math.max(-1, ...draft.rows.map(({ key }) => key)) + 1,
      name: '',
      quantity: '1',
      measure: 'unit'
    }
  ]
})

const filled = (draft: EditableDraft): readonly DraftRow[] =>
  draft.rows.filter(({ name }) => name.trim() !== '')

const amount = (text: string): number => Number(text)

const validAmount = (text: string): boolean =>
  text.trim() !== '' && Number.isFinite(amount(text)) && amount(text) > 0

/** The first thing to fix before the draft can be saved; null when it can. Rows with no name are ignored. */
export const problemWith = (draft: EditableDraft): Problem | null => {
  const portions = amount(draft.portions)
  if (draft.name.trim() === '') return 'name'
  if (!Number.isInteger(portions) || portions < 1 || portions > MAX_PORTIONS)
    return 'portions'
  const rows = filled(draft)
  if (rows.length === 0) return 'ingredients'
  return rows.every(({ quantity }) => validAmount(quantity)) ? null : 'quantity'
}

/**
 * The recipe's instructions for a draft: the steps as numbered lines, then the source page.
 * With no steps it is the source page alone, as imported recipes were saved before; null when
 * there is neither.
 */
export const toInstructions = (
  steps: readonly string[],
  sourceUrl: string
): string | null => {
  const lines = steps
    .map((step) => step.trim())
    .filter((step) => step !== '')
    .map((step, index) => `${index + 1}. ${step}`)
  if (lines.length === 0) return sourceUrl === '' ? null : sourceUrl
  const numbered = lines.join('\n')
  return sourceUrl === '' ? numbered : `${numbered}\n\nSource: ${sourceUrl}`
}

/**
 * The saveRecipe input for a checked draft. The steps and the source page are kept as the
 * recipe's instructions; the default picture is used (no image is fetched from the other site).
 */
export const toRecipeInput = (draft: EditableDraft): RecipeInput => ({
  name: draft.name.trim(),
  portions: amount(draft.portions),
  ingredients: filled(draft).map((row) => ({
    name: row.name.trim(),
    quantity: amount(row.quantity),
    measure: row.measure.trim() === '' ? 'unit' : row.measure.trim(),
    category: 'Generic',
    ingredientId: ''
  })),
  picture_url: '',
  libraryId: null,
  instructions: toInstructions(draft.steps, draft.sourceUrl),
  customisations: { added: [], removed: [], changed: [], portions: null }
})
