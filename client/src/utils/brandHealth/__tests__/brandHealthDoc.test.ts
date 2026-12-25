/*
 * D.20: docs/BRAND_HEALTH.md describes the brand health dashboard: an admin-only view of key
 * event counts from the opt-in Postgres event log (D.6, PR #392). On 21 Dec 2026 the owner
 * chose opt-in Postgres event logging and an admin role, replacing the local-only stance of #222.
 * This keeps the doc in step with the code.
 */
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { EVENT_NAMES } from '../../analytics/events'
import { FLAGS } from '../../flags/flags'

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

  it("records the owner's 21 Dec 2026 decision: opt-in Postgres event logging and an admin role", () => {
    expect(DOC).toMatch(/opt-in Postgres event logging/)
    expect(DOC).toMatch(/admin role/)
    expect(DOC).toContain('#222')
  })

  it('records the Supabase gap: the counts come from the existing Postgres', () => {
    expect(DOC).toMatch(/does not use Supabase/)
  })

  it.each([...EVENT_NAMES])('names the key event %s', (name) => {
    expect(DOC).toContain('`' + name + '`')
  })

  it('points to D.6 (#392), which adds the analytics_events table', () => {
    expect(DOC).toContain('#392')
    expect(DOC).toContain('analytics_events')
  })

  it('names the admin endpoint, its switch and the admin allowlist, matching the server', () => {
    expect(DOC).toContain('GET /admin/brand-health')
    expect(DOC).toContain('BRAND_HEALTH=on')
    expect(DOC).toContain('ADMIN_USER_IDS')
    const route = read('server/src/brandHealth/route.ts')
    expect(route).toContain('brandHealthEnabled')
    expect(read('server/api.ts')).toContain("app.get('/admin/brand-health'")
    expect(read('server/src/brandHealth/summary.ts')).toContain(
      "env['BRAND_HEALTH'] === 'on'"
    )
    expect(read('server/src/brandHealth/admin.ts')).toContain(
      "env['ADMIN_USER_IDS']"
    )
  })

  it('names the client page and its flag, matching the client', () => {
    expect(DOC).toContain('/admin/brand-health')
    expect(DOC).toContain('`brandhealth` flag')
    expect(FLAGS).toContain('brandhealth')
    expect(read('client/src/App.tsx')).toContain('path="/admin/brand-health"')
  })

  it('records that the view is protected: 401 when not signed in, 403 when not an admin', () => {
    expect(DOC).toMatch(/401/)
    expect(DOC).toMatch(/403/)
  })
})
