/* List-add feedback (A.16): the ids that appeared after the first render. */
import { useState } from 'react'

interface Seen {
  /** the ids of the render this state describes */
  readonly ids: readonly string[]
  /** every id shown so far */
  readonly before: ReadonlySet<string>
  readonly added: ReadonlySet<string>
}

const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i])

const advance = (seen: Seen, ids: readonly string[]): Seen => {
  if (sameIds(seen.ids, ids)) return seen
  return {
    ids,
    before: new Set([...seen.before, ...ids]),
    added: new Set(ids.filter((id) => !seen.before.has(id)))
  }
}

/** Ids shown now that were not shown before; empty on the first render. */
export const useJustAdded = (ids: readonly string[]): ReadonlySet<string> => {
  const [seen, setSeen] = useState<Seen>(() => ({
    ids,
    before: new Set(ids),
    added: new Set()
  }))
  const next = advance(seen, ids)
  if (next !== seen) setSeen(next)
  return next.added
}
