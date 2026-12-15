/** A library row, the fields the dish view is allowed to read. */
export type LibraryRow = {
  id: string
  name: string
  cuisine: string
  category?: string
  authenticity_score: number
  name_line?: string
  name_variations?: string[]
  description?: string
  family?: string
  sources?: { title?: string; url?: string }[]
}

/** One dish the index may show. Score 2 and below are never here. */
export type IndexedDish = {
  id: string
  name: string
  cuisine: string
  category: string
  score: 3 | 4 | 5
  nameLine: string
  aliases: string[]
  description: string
  family: string
  sources: { title: string; url: string }[]
}

const QUANTITY =
  /\b\d+\s*(?:g|kg|ml|l|tsp|tbsp|cups?|minutes?|hours?)\b/i

const showDescription = (description: string | undefined): string => {
  if (!description) return ''
  if (QUANTITY.test(description)) return ''
  return description
}

const sourcesOf = (
  sources: LibraryRow['sources']
): IndexedDish['sources'] => {
  const out: IndexedDish['sources'] = []
  for (const source of sources ?? []) {
    const title = source.title?.trim() ?? ''
    const url = source.url?.trim() ?? ''
    if (title && url) out.push({ title, url })
  }
  return out
}

/** Score 3, 4, and 5 only. Stored cuisine and name line are copied, not rewritten. */
export const indexDishes = (rows: readonly LibraryRow[]): IndexedDish[] => {
  const out: IndexedDish[] = []
  for (const row of rows) {
    if (
      row.authenticity_score !== 3 &&
      row.authenticity_score !== 4 &&
      row.authenticity_score !== 5
    ) {
      continue
    }
    out.push({
      id: row.id,
      name: row.name,
      cuisine: row.cuisine,
      category: row.category ?? '',
      score: row.authenticity_score,
      nameLine: (row.name_line ?? '').trim(),
      aliases: (row.name_variations ?? []).filter((alias) => alias.trim()),
      description: showDescription(row.description),
      family: (row.family ?? '').trim(),
      sources: sourcesOf(row.sources)
    })
  }
  return out
}

/** Name and other names only. The heading stays the primary name. */
export const searchDishes = (
  dishes: readonly IndexedDish[],
  query: string
): IndexedDish[] => {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...dishes]
  return dishes.filter(
    (dish) =>
      dish.name.toLowerCase().includes(needle) ||
      dish.aliases.some((alias) => alias.toLowerCase().includes(needle))
  )
}

export const filterDishes = (
  dishes: readonly IndexedDish[],
  cuisine: string,
  category: string
): IndexedDish[] =>
  dishes.filter(
    (dish) =>
      (cuisine === '' || dish.cuisine === cuisine) &&
      (category === '' || dish.category === category)
  )

/** Other dishes that share a family. Records are not merged. */
export const siblingDishes = (
  dishes: readonly IndexedDish[],
  dish: IndexedDish
): IndexedDish[] => {
  if (!dish.family) return []
  return dishes.filter(
    (other) => other.id !== dish.id && other.family === dish.family
  )
}

export const attestationKey = (
  score: IndexedDish['score']
): 'dish.attest5' | 'dish.attest4' | 'dish.attest3' => {
  if (score === 5) return 'dish.attest5'
  if (score === 4) return 'dish.attest4'
  return 'dish.attest3'
}
