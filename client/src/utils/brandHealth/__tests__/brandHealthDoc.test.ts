/*
 * D.20: docs/BRAND_HEALTH.md records why the brand health dashboard (an admin view of key event
 * counts from Supabase) is not built: events are logged on the device only, by the owner's decision
 * on #222, and the repo does not use Supabase. This keeps the record true against the code.
 */
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { EVENT_NAMES } from '../../analytics/events'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const read = (path: string) => {
  const full = join(ROOT, path)
  return existsSync(full) ? readFileSync(full, 'utf8') : ''
}
const DOC = read('docs/BRAND_HEALTH.md')

describe('docs/BRAND_HEALTH.md (D.20)', () => {
  it('exists', () => {
    expect(DOC).not.toBe('')
  })

  it('records the local-only analytics decision', () => {
    expect(DOC).toMatch(/local logging only/i)
    expect(DOC).toContain('#222')
  })

  it('records the Supabase gap', () => {
    expect(DOC).toMatch(/Supabase/)
    expect(DOC).toMatch(/does not use Supabase/)
  })

  it.each([...EVENT_NAMES])('names the logged event %s', (name) => {
    expect(DOC).toContain('`' + name + '`')
  })

  it('points to the owner analytics view in A.20 (#347)', () => {
    expect(DOC).toContain('#347')
  })

  it('records whether a server events table exists, matching the migrations', () => {
    const dir = join(ROOT, 'server', 'migrations')
    const events = readdirSync(dir)
      .filter((name) => name.endsWith('.sql'))
      .some((name) =>
        /create table\s+(if not exists\s+)?(analytics_events|events)/i.test(
          readFileSync(join(dir, name), 'utf8')
        )
      )
    expect(DOC).toContain(
      events ? 'Server events table: present' : 'Server events table: not built'
    )
  })

  it('says sending events to a server needs a consent decision', () => {
    expect(DOC).toMatch(/consent decision/i)
  })
})
