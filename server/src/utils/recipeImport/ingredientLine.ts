/* A.4: one recipe-ingredient line ("1 1/2 cups red lentils, rinsed") as name, quantity and measure. */

export interface DraftIngredient {
  readonly name: string
  readonly quantity: number
  readonly measure: string
}

/** Unit words by the app's measure names (en.json "measure"). Anything else stays in the name. */
const UNITS: Readonly<Record<string, string>> = {
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  ml: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  l: 'L',
  litre: 'L',
  litres: 'L',
  liter: 'L',
  liters: 'L',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  cup: 'cup',
  cups: 'cup',
  clove: 'clove',
  cloves: 'clove',
  bunch: 'bunch',
  bunches: 'bunch',
  stalk: 'stalk',
  stalks: 'stalk'
}

const FRACTIONS: Readonly<Record<string, number>> = {
  '½': 1 / 2,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅓': 1 / 3,
  '⅔': 2 / 3
}

const AMOUNT =
  /^(\d+(?:\.\d+)?\s*[½¼¾⅓⅔]|\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔])/

/** "1 1/2", "1½", "1/2", "0.5", "½", "2" as a number; null for anything else. */
const amountOf = (text: string): number | null => {
  const mixed = /^(\d+(?:\.\d+)?)\s*([½¼¾⅓⅔])$/.exec(text)
  if (mixed !== null) return Number(mixed[1]) + (FRACTIONS[mixed[2] ?? ''] ?? 0)
  const fraction = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(text)
  if (fraction !== null) {
    const bottom = Number(fraction[3])
    return bottom === 0
      ? null
      : Number(fraction[1] ?? 0) + Number(fraction[2]) / bottom
  }
  return FRACTIONS[text] ?? (/^\d+(?:\.\d+)?$/.test(text) ? Number(text) : null)
}

const whole = (line: string): DraftIngredient => ({
  name: line,
  quantity: 1,
  measure: 'unit'
})

/** A line as an ingredient; null for a blank one. A line it cannot split is kept whole, never dropped. */
export const parseIngredientLine = (line: string): DraftIngredient | null => {
  const text = line.trim().replace(/\s+/g, ' ')
  if (text === '') return null
  const found = AMOUNT.exec(text)
  const quantity = found === null ? 1 : amountOf(found[0])
  if (quantity === null || quantity <= 0) return whole(text)
  const rest = text
    .slice(found === null ? 0 : found[0].length)
    .replace(/\([^)]*\)/g, ' ')
    .trim()
  const word = /^([A-Za-z]+)\.?(?:\s+(.*))?$/.exec(rest)
  const unit = word === null ? undefined : UNITS[(word[1] ?? '').toLowerCase()]
  const named = (unit === undefined ? rest : (word?.[2] ?? ''))
    .replace(/^of\s+/i, '')
    .split(',')[0]
    ?.trim()
  return named === undefined || named === ''
    ? whole(text)
    : {
        name: named,
        quantity: Math.round(quantity * 1000) / 1000,
        measure: unit ?? 'unit'
      }
}
