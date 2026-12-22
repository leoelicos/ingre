import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/* A.11: what Chrome needs to offer "install" - a manifest with name, icons, start_url and a display mode. */

const root = join(__dirname, '..', '..', '..', '..')
const manifest = JSON.parse(
  readFileSync(join(root, 'public', 'manifest.json'), 'utf8')
) as Record<string, unknown>
const html = readFileSync(join(root, 'index.html'), 'utf8')

interface Icon {
  src: string
  sizes: string
  type: string
}
const icons = manifest['icons'] as Icon[]

describe('web app manifest (A.11)', () => {
  it('is installable: a name, a start URL and a standalone display', () => {
    expect(manifest['name']).toBe('ingre')
    expect(manifest['short_name']).toBe('ingre')
    expect(manifest['start_url']).toBe('/')
    expect(manifest['scope']).toBe('/')
    expect(manifest['id']).toBe('/')
    expect(manifest['display']).toBe('standalone')
    expect(typeof manifest['description']).toBe('string')
  })

  it('has 192 and 512 pixel PNG icons that exist', () => {
    for (const size of ['192x192', '512x512']) {
      const icon = icons.find((entry) => entry.sizes === size)
      expect(icon?.type).toBe('image/png')
      expect(existsSync(join(root, 'public', icon?.src ?? 'missing'))).toBe(
        true
      )
    }
  })

  it('agrees with the page: linked, and the same theme colour', () => {
    expect(html).toMatch(/rel="manifest"\s+href="\/manifest.json"/)
    expect(html).toContain(`content="${String(manifest['theme_color'])}"`)
  })
})
