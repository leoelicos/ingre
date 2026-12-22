/*
 * Keeps docs/FEATURE_FLAGS.md in step with the client flags: every flag in FLAGS has a row in
 * the client flags table, and the table names no flag that FLAGS does not have.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { FLAGS } from '../flags'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const DOC = readFileSync(join(ROOT, 'docs', 'FEATURE_FLAGS.md'), 'utf8')

/** The lines of the "## Client flags" section, up to the next heading. */
const clientSection = (doc: string): string => {
  const start = doc.indexOf('\n## Client flags')
  if (start === -1) return ''
  const end = doc.indexOf('\n## ', start + 1)
  return doc.slice(start, end === -1 ? undefined : end)
}

/** Flag names in the first cell of each table row: | `name` | ... | */
const documentedFlags = [
  ...clientSection(DOC).matchAll(/^\|\s*`([a-z]+)`\s*\|/gm)
].map(([, name = '']) => name)

describe('docs/FEATURE_FLAGS.md', () => {
  it('has a client flags table', () => {
    expect(documentedFlags.length).toBeGreaterThan(0)
  })

  it.each(FLAGS)('documents the %s flag', (flag) => {
    expect(documentedFlags).toContain(flag)
  })

  it('documents no flag that flags.ts does not export', () => {
    const known: readonly string[] = FLAGS
    expect(documentedFlags.filter((name) => !known.includes(name))).toEqual([])
  })

  it('documents each flag once', () => {
    expect(new Set(documentedFlags).size).toBe(documentedFlags.length)
  })
})
