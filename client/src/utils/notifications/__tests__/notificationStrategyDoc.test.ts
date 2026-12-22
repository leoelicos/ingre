/*
 * D.11: docs/NOTIFICATIONS.md records the notification and engagement strategy: local notifications
 * and in-app alerts only, no remote push. This keeps the record true against the code on main. It
 * does not decide wording, timing or which channels each platform gets; those are the owner's.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const DOC_PATH = join(ROOT, 'docs', 'NOTIFICATIONS.md')
const DOC = existsSync(DOC_PATH) ? readFileSync(DOC_PATH, 'utf8') : ''

const REMOTE_PUSH = [
  'web-push',
  'firebase-admin/messaging',
  '@parse/node-apn',
  'apn',
  'expo-server-sdk',
  'onesignal',
  '@onesignal/node-onesignal',
  'pusher'
]

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

const sourceFiles = (dir: string): string[] => {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (name === 'node_modules' || name === 'build' || name === '.build')
      return []
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|js|jsx|swift|kt)$/.test(name) ? [path] : []
  })
}

// Only app code: this test names the patterns it looks for.
const appFiles = (dir: string) =>
  sourceFiles(dir).filter(
    (file) => !file.includes('__tests__') && !/\.test\./.test(file)
  )

const usesAny = (files: string[], pattern: RegExp) =>
  files.some((file) => pattern.test(readFileSync(file, 'utf8')))

describe('docs/NOTIFICATIONS.md notification strategy', () => {
  it('exists', () => {
    expect(DOC).not.toBe('')
  })

  it('states local notifications and in-app alerts, with no remote push', () => {
    expect(DOC).toMatch(/local notifications/i)
    expect(DOC).toMatch(/in-app/i)
    expect(DOC).toMatch(/no remote push/i)
  })

  it('points to the iOS expiry reminders (C.10) and the web expiry pantry (A.6)', () => {
    expect(DOC).toContain('#376')
    expect(DOC).toContain('#335')
  })

  it('says the wording and channel choices are not decided', () => {
    expect(DOC).toMatch(/not decided/i)
  })

  it('has no remote push library in the client or server dependencies', () => {
    const deps = ['client', 'server'].flatMap((pkg) => {
      const json = readJson(join(ROOT, pkg, 'package.json'))
      return Object.keys({ ...json.dependencies, ...json.devDependencies })
    })
    expect(deps.filter((name) => REMOTE_PUSH.includes(name))).toEqual([])
    // firebase-admin is a server dependency, but only for Auth; messaging is never imported.
    expect(
      usesAny(
        appFiles(join(ROOT, 'server', 'src')),
        /firebase-admin\/messaging|getMessaging/
      )
    ).toBe(false)
  })

  it('has no push service worker or Notification API use in the web client', () => {
    expect(
      usesAny(
        appFiles(join(ROOT, 'client', 'src')),
        /showNotification|PushManager|new Notification\(|serviceWorker\.register/
      )
    ).toBe(false)
  })

  it('records whether iOS schedules local notifications on main', () => {
    const onMain = usesAny(
      appFiles(join(ROOT, 'ios')),
      /UNUserNotificationCenter/
    )
    expect(DOC).toContain(
      onMain
        ? 'iOS local notifications: on main'
        : 'iOS local notifications: not on main'
    )
  })

  it('records whether the web expiry alert is on main', () => {
    const onMain = existsSync(
      join(ROOT, 'client', 'src', 'pages', 'List', 'ExpiryPantry.tsx')
    )
    expect(DOC).toContain(
      onMain
        ? 'Web in-app expiry alert: on main'
        : 'Web in-app expiry alert: not on main'
    )
  })

  it('records that Android has no notifications', () => {
    const android = usesAny(
      appFiles(join(ROOT, 'android')),
      /NotificationManager|NotificationCompat|AlarmManager/
    )
    expect(android).toBe(false)
    expect(DOC).toMatch(/Android[^\n]*no notifications/i)
  })
})
