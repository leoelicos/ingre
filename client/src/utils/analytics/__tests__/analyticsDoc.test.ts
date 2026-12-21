/*
 * D.6: docs/ANALYTICS.md is the privacy note for the event log. This keeps it true: it names every
 * event the code can log, the storage key and the cap, and says sending is opt-in. The
 * wording is the owner's to approve; this only checks the facts match the code.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { EVENT_LOG_KEY, EVENT_NAMES, MAX_EVENTS } from '../events'

const DOC = readFileSync(
  join(__dirname, '..', '..', '..', '..', '..', 'docs', 'ANALYTICS.md'),
  'utf8'
)
const PRIVACY =
  DOC.split(/^## /m).find((part) => part.startsWith('Privacy note')) ?? ''

describe('docs/ANALYTICS.md privacy note', () => {
  it('exists as its own section', () => {
    expect(PRIVACY).not.toBe('')
  })

  it.each([...EVENT_NAMES])('names the event %s', (name) => {
    expect(PRIVACY).toContain('`' + name + '`')
  })

  it('names where the log is kept and how much of it', () => {
    expect(PRIVACY).toContain(EVENT_LOG_KEY)
    expect(PRIVACY).toContain(`${MAX_EVENTS}`)
  })

  it('says sending is opt-in, behind the flag and consent, and what is never logged', () => {
    expect(PRIVACY).toMatch(/nothing is sent/i)
    expect(PRIVACY).toMatch(/opt-in/i)
    expect(PRIVACY).toContain('`?flags=analytics`')
    expect(PRIVACY).toContain('`analytics_events`')
    expect(PRIVACY).toContain('`ANALYTICS_EVENTS`')
    expect(PRIVACY).toMatch(/no cookies/i)
    expect(PRIVACY).toMatch(/name|email/i)
  })

  it('says the wording is not legal text and is not approved', () => {
    expect(PRIVACY).toMatch(/not legal text/i)
    expect(PRIVACY).toMatch(/not reviewed yet/i)
  })

  it('records that the server events table is built and opt-in', () => {
    expect(PRIVACY).toMatch(/server events table: built, opt-in/i)
    expect(PRIVACY).not.toMatch(/not built/i)
  })
})
