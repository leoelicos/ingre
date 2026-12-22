/*
 * D.8: docs/PRESENCE.md lists how the name and the app icon appear on the web, iOS and Android.
 * This keeps the table true: every name it quotes is the one in the source file, and every image
 * it lists exists. Which name or tagline is right is the owner's decision; this only checks facts.
 */
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const DOC = read('docs/PRESENCE.md')

/** Rows written as: | where | SOURCE | "name" | (SOURCE in backticks) */
const nameRows = [
  ...DOC.matchAll(/^\|\s*[^|]+\|\s*`([^`]+)`\s*\|\s*"([^"]+)"\s*\|$/gm)
].map(([, source = '', name = '']) => ({ source, name }))

/** Image rows written as: | where | PATH | (PATH in backticks) */
const imageRows = [
  ...DOC.matchAll(/^\|\s*[^|]+\|\s*`([^`]+\.(?:png|svg))`\s*\|$/gm)
].map(([, path = '']) => path)

describe('docs/PRESENCE.md', () => {
  it('lists the names used on the web, iOS and Android', () => {
    expect(nameRows.map(({ source }) => source)).toEqual(
      expect.arrayContaining([
        'client/index.html',
        'client/public/manifest.json',
        'ios/project.yml',
        'android/app/src/main/res/values/strings.xml'
      ])
    )
  })

  it.each(nameRows)(
    'quotes the name in $source as it is',
    ({ source, name }) => {
      expect(read(source)).toContain(name)
    }
  )

  it('lists the icon files of each platform, and each exists', () => {
    expect(imageRows.length).toBeGreaterThanOrEqual(4)
    for (const path of imageRows)
      expect(existsSync(join(ROOT, path))).toBe(true)
  })

  it('says the tagline is not decided and the doc is not reviewed', () => {
    expect(DOC).toMatch(/tagline[^\n]*not decided/i)
    expect(DOC).toMatch(/not reviewed yet/i)
  })
})
