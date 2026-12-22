/*
 * D.4: docs/platforms.md holds the desktop / mobile / iOS / Android strengths matrix and tags every
 * plan item with a platform. This keeps it complete: each item in the plan doc has exactly one
 * tag, no row names an item the plan does not have, and every source the matrix cites exists.
 * The choices themselves (what each platform is best at, which tag an item gets) are the owner's.
 */
import { existsSync, readFileSync, readdirSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..')
const GUIDE = readFileSync(join(ROOT, 'docs', 'platforms.md'), 'utf8')
const planFile = readdirSync(join(ROOT, 'plans')).find((name) =>
  /^Ingre_recommendations_.*\.md$/.test(name)
)
const PLAN = readFileSync(join(ROOT, 'plans', planFile ?? ''), 'utf8')

const TAGS = ['Web', 'Server', 'iOS', 'Android', 'Shared']

const planItems = [...PLAN.matchAll(/^## ([A-D]\.\d+) /gm)].map(
  ([, id = '']) => id
)
const tagRows = [
  ...GUIDE.matchAll(/^\|\s*([A-D]\.\d+)\s*\|[^|]*\|\s*(\w+)\s*\|$/gm)
].map(([, id = '', tag = '']) => ({ id, tag }))

describe('docs/platforms.md', () => {
  it('has the matrix, the shared core and the roadmap tags', () => {
    for (const title of ['Strengths matrix', 'Shared core', 'Roadmap tags']) {
      expect(GUIDE).toContain(`## ${title}`)
    }
  })

  it('tags every plan item exactly once', () => {
    expect(planItems).toHaveLength(80)
    expect(tagRows.map(({ id }) => id).sort()).toEqual([...planItems].sort())
  })

  it('uses only the known tags', () => {
    for (const { tag } of tagRows) expect(TAGS).toContain(tag)
  })

  it('cites docs that exist', () => {
    const cited = [...GUIDE.matchAll(/`(docs\/[\w./-]+\.md)`/g)].map(
      ([, path = '']) => path
    )
    expect(cited.length).toBeGreaterThan(0)
    for (const path of cited) expect(existsSync(join(ROOT, path))).toBe(true)
  })

  it('leaves the choices to the owner', () => {
    expect(GUIDE).toMatch(/not reviewed yet/i)
  })
})
