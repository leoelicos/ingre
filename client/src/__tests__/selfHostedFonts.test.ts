import { readFileSync } from 'fs'
import { dirname, join } from 'path'

const read = (path: string) => readFileSync(join(__dirname, path), 'utf8')

const GOOGLE_FONTS = /fonts\.(googleapis|gstatic)\.com/

describe('self-hosted fonts (#176)', () => {
  it.each(['../index.css', '../index.tsx', '../../index.html'])(
    '%s makes no Google Fonts request',
    (path) => {
      expect(read(path)).not.toMatch(GOOGLE_FONTS)
    }
  )

  it('loads Poppins 400 and Open Sans (width axis) from @fontsource', () => {
    const entry = read('../index.tsx')
    expect(entry).toContain("import '@fontsource/poppins/400.css'")
    expect(entry).toContain("import '@fontsource-variable/open-sans/wdth.css'")
  })
  const editorial = [
    ...[500, 600].map((weight) => ({
      family: 'Cormorant Garamond',
      pkg: 'cormorant-garamond',
      weight
    })),
    ...[400, 500, 600, 700].map((weight) => ({
      family: 'Plus Jakarta Sans',
      pkg: 'plus-jakarta-sans',
      weight
    }))
  ]

  it.each(editorial)(
    'loads $family $weight as local woff2 with latin and latin-ext',
    ({ family, pkg, weight }) => {
      const entry = read('../index.tsx')
      for (const subset of ['latin', 'latin-ext']) {
        const cssPath =
          '@fontsource/' + pkg + '/' + subset + '-' + weight + '.css'
        expect(entry).toContain("import '" + cssPath + "'")
        const css = readFileSync(
          join(
            dirname(require.resolve('@fontsource/' + pkg + '/package.json')),
            subset + '-' + weight + '.css'
          ),
          'utf8'
        )
        expect(css).toContain("font-family: '" + family + "'")
        expect(css).toContain('font-display: swap')
        expect(css).toContain('font-weight: ' + weight)
        const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1] ?? '')
        expect(urls).toHaveLength(1)
        expect(urls[0]).toMatch(/^\.\/files\/[^/]+\.woff2$/)
        if (subset === 'latin') {
          const ranges = /unicode-range:\s*([^;]+);/.exec(css)?.[1] ?? ''
          const hasAccent = ranges.split(',').some((range) => {
            const [start, end = start] = range
              .trim()
              .replace('U+', '')
              .split('-')
            const code = 'é'.charCodeAt(0)
            return (
              code >= parseInt(start ?? '', 16) &&
              code <= parseInt(end ?? '', 16)
            )
          })
          expect(hasAccent).toBe(true)
        }
      }
    }
  )

  it('keeps the existing font fallbacks and bundles no Japanese fonts', () => {
    const theme = read('../styles/theme.css')
    const stack = (name: string): string[] => {
      const line = theme.split(name + ':')[1]?.split(';')[0]
      return (line ?? '')
        .split(',')
        .map((font) => font.trim().replace(/'/g, ''))
    }
    expect(stack('--font-serif')).toEqual([
      'Cormorant Garamond',
      'EB Garamond',
      'Shippori Mincho',
      'Hiragino Mincho ProN',
      'Yu Mincho',
      'Georgia',
      'serif'
    ])
    expect(stack('--font-sans')).toEqual([
      'Plus Jakarta Sans',
      'Source Sans 3',
      'Hiragino Kaku Gothic ProN',
      'Yu Gothic',
      'Poppins',
      'Open Sans Variable',
      'system-ui',
      'sans-serif'
    ])
    expect(read('../index.tsx')).not.toMatch(
      /fontsource.*(?:noto.*jp|shippori|hiragino)/i
    )
  })
})
