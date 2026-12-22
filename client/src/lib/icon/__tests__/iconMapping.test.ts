/*
 * D.5: the web SVG icons and the iOS SF Symbols share one mapping, docs/ICONS.md
 * (Leo, 21 Dec 2026: SF Symbols are allowed on iOS; web keeps open-source SVGs).
 * This keeps the doc, the web icon module and ios/IngreCore Icons.swift in step.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import * as iconModule from '../Icon'

const root = join(__dirname, '../../../../..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

const iconSource = read('client/src/lib/icon/Icon.tsx')
const doc = read('docs/ICONS.md')
const swift = read('ios/IngreCore/Sources/IngreCore/Icons.swift')

type Row = { section: string; web: string; glyph: string; sf: string }

/** Rows of the mapping table: | Section | `WebExport` | glyph | `sf.symbol` | */
const docRows = (): Row[] =>
  doc
    .split('\n')
    .map((line) =>
      /^\|\s*([^|]+?)\s*\|\s*`(IngreIcon\w+)`\s*\|\s*([^|]+?)\s*\|\s*`([a-z0-9.]+)`\s*\|$/.exec(
        line
      )
    )
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({
      section: m[1] ?? '',
      web: m[2] ?? '',
      glyph: m[3] ?? '',
      sf: m[4] ?? ''
    }))

/** Each `export const IngreIconX` with the Font Awesome name or .svg file it draws, and its section comment. */
const webIcons = (): { web: string; glyph: string; section: string }[] => {
  const out: { web: string; glyph: string; section: string }[] = []
  let section = ''
  const re =
    /\/\* ([^*]+?) \*\/|export const (IngreIcon\w+)[\s\S]*?(?:icon=\{\['fas', '([\w-]+)'\]\}|src="\/images\/([\w.-]+\.svg)")/g
  let m: RegExpExecArray | null
  while ((m = re.exec(iconSource)) !== null) {
    if (m[1] !== undefined) section = m[1]
    else out.push({ web: m[2] ?? '', glyph: m[3] ?? m[4] ?? '', section })
  }
  return out
}

/** Swift `case .role: "value"` pairs inside one computed property. */
const swiftCases = (property: string): Record<string, string> => {
  const start = swift.indexOf('var ' + property)
  const body = swift.slice(start, swift.indexOf('\n    }', start))
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/case \.(\w+): "([^"]*)"/g))
    if (m[1] !== undefined) out[m[1]] = m[2] ?? ''
  return out
}

describe('D.5 icon mapping', () => {
  const rows = docRows()
  const web = webIcons()

  it('lists every web icon once in docs/ICONS.md', () => {
    expect(rows.map((r) => r.web).sort()).toEqual(web.map((w) => w.web).sort())
    expect(rows.length).toBe(
      Object.keys(iconModule).filter((n) => n.startsWith('IngreIcon')).length
    )
  })

  it('records the glyph and section each web icon uses', () => {
    for (const w of web) {
      const row = rows.find((r) => r.web === w.web)
      expect(row?.glyph).toBe(w.glyph)
      expect(row?.section).toBe(w.section)
    }
  })

  it('maps every doc row to the same SF Symbol in Icons.swift', () => {
    const exports = swiftCases('webExport')
    const symbols = swiftCases('sfSymbol')
    const roles = Object.keys(exports)
    expect(roles.length).toBe(rows.length)
    for (const role of roles) {
      const row = rows.find((r) => r.web === exports[role])
      expect(row?.sf).toBe(symbols[role])
      expect(symbols[role]).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/)
    }
  })

  it('records the 21 Dec 2026 decision and the iOS flag', () => {
    expect(doc).toContain('21 Dec 2026')
    expect(doc).toContain('SF Symbols')
    expect(doc).toContain('-IngreIcons')
    expect(swift).toContain('"-IngreIcons"')
  })
})
