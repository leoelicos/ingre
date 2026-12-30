import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** Serve @font-face declarations in their own hashed stylesheet, keeping the main CSS small. */
export const fontsCss = (): Plugin => ({
  name: 'ingre-separate-fonts-css',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const entry = Object.values(bundle).find(
        (item) => item.type === 'chunk' && item.isEntry
      )
      if (!entry || entry.type !== 'chunk') return
      const css = [...(entry.viteMetadata?.importedCss ?? [])]
      const mainName = css.find((name) => /^assets\/index-.*\.css$/.test(name))
      if (!mainName) return
      const main = bundle[mainName]
      const html = bundle['index.html']
      if (!main || main.type !== 'asset' || !html || html.type !== 'asset')
        throw new Error(
          'Could not find the entry CSS and HTML to separate fonts'
        )
      const source = String(main.source)
      const faces = source.match(/@font-face\{[^}]*\}/g) ?? []
      if (faces.length === 0) return
      const fonts = faces.join('')
      const hash = createHash('sha256').update(fonts).digest('hex').slice(0, 8)
      const fileName = `assets/fonts-${hash}.css`
      main.source = source.replace(/@font-face\{[^}]*\}/g, '')
      this.emitFile({ type: 'asset', fileName, source: fonts })
      const link = `<link rel="stylesheet" crossorigin href="/${fileName}">`
      html.source = String(html.source).replace('</head>', link + '</head>')
    }
  }
})
