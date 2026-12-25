/*
 * D.17: a small reader for the Markdown used by docs/PRIVACY_POLICY.md (headings, paragraphs,
 * a block quote, bullet lists, a rule, bold, italic, inline code and links), so the /privacy
 * page shows the policy file itself without adding a Markdown library to the bundle.
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'link'; href: string; children: Inline[] }

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; id: string; children: Inline[] }
  | { kind: 'paragraph'; children: Inline[] }
  | { kind: 'quote'; children: Inline[] }
  | { kind: 'list'; items: Inline[][] }
  | { kind: 'rule' }

/** GitHub's heading anchor: lower case, punctuation dropped, spaces to hyphens. */
export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/ /g, '-')

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/

export const parseInline = (text: string): Inline[] => {
  const out: Inline[] = []
  let rest = text
  while (rest !== '') {
    const match = INLINE.exec(rest)
    if (match === null) {
      out.push({ kind: 'text', text: rest })
      break
    }
    if (match.index > 0)
      out.push({ kind: 'text', text: rest.slice(0, match.index) })
    const [, code, strong, em, label, href] = match
    if (code !== undefined) out.push({ kind: 'code', text: code })
    else if (strong !== undefined)
      out.push({ kind: 'strong', children: parseInline(strong) })
    else if (em !== undefined)
      out.push({ kind: 'em', children: parseInline(em) })
    else
      out.push({
        kind: 'link',
        href: String(href),
        children: parseInline(String(label))
      })
    rest = rest.slice(match.index + match[0].length)
  }
  return out
}

const headingLevel = (line: string): 1 | 2 | 3 | null => {
  if (line.startsWith('### ')) return 3
  if (line.startsWith('## ')) return 2
  if (line.startsWith('# ')) return 1
  return null
}

export const parseMarkdown = (source: string): Block[] => {
  const blocks: Block[] = []
  const chunks = source.replace(/\r\n/g, '\n').split(/\n\s*\n/)
  for (const chunk of chunks) {
    const lines = chunk
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
    const first = lines.length === 0 ? '' : String(lines[0])
    if (first === '') continue
    if (first === '---') {
      blocks.push({ kind: 'rule' })
      continue
    }
    const level = headingLevel(first)
    if (level !== null) {
      const text = first.slice(level + 1)
      blocks.push({
        kind: 'heading',
        level,
        id: slug(text),
        children: parseInline(text)
      })
      continue
    }
    if (first.startsWith('> ')) {
      blocks.push({
        kind: 'quote',
        children: parseInline(
          lines.map((line) => line.replace(/^> ?/, '')).join(' ')
        )
      })
      continue
    }
    if (first.startsWith('* ')) {
      blocks.push({
        kind: 'list',
        items: lines.map((line) => parseInline(line.slice(2)))
      })
      continue
    }
    blocks.push({ kind: 'paragraph', children: parseInline(lines.join(' ')) })
  }
  return blocks
}
