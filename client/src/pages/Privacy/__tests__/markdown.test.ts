import { parseInline, parseMarkdown, slug } from '../markdown'

describe('privacy policy Markdown (D.17)', () => {
  it('reads Windows line endings, and skips blank chunks', () => {
    expect(
      parseMarkdown('\r\n\r\n# T\r\n\r\n   \r\n\r\nText').map((b) => b.kind)
    ).toEqual(['heading', 'paragraph'])
  })

  it('makes GitHub-style heading anchors', () => {
    expect(slug('What we collect and why')).toBe('what-we-collect-and-why')
    expect(slug('Right to Erasure / "To Be Forgotten"!')).toBe(
      'right-to-erasure--to-be-forgotten'
    )
  })

  it('reads bold, italic, code and links inside a line', () => {
    expect(
      parseInline('a **b** and *c* and `d` and [e](https://x.test) [f](#g)')
    ).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'strong', children: [{ kind: 'text', text: 'b' }] },
      { kind: 'text', text: ' and ' },
      { kind: 'em', children: [{ kind: 'text', text: 'c' }] },
      { kind: 'text', text: ' and ' },
      { kind: 'code', text: 'd' },
      { kind: 'text', text: ' and ' },
      {
        kind: 'link',
        href: 'https://x.test',
        children: [{ kind: 'text', text: 'e' }]
      },
      { kind: 'text', text: ' ' },
      { kind: 'link', href: '#g', children: [{ kind: 'text', text: 'f' }] }
    ])
  })

  it('keeps plain text, and nested bold inside a link', () => {
    expect(parseInline('plain')).toEqual([{ kind: 'text', text: 'plain' }])
    expect(parseInline('[**x**](#y)')).toEqual([
      {
        kind: 'link',
        href: '#y',
        children: [{ kind: 'strong', children: [{ kind: 'text', text: 'x' }] }]
      }
    ])
  })

  it('reads headings, paragraphs, quotes, lists and rules', () => {
    const blocks = parseMarkdown(
      [
        '# Title',
        '',
        '> Quoted',
        '> more',
        '',
        '*Last updated: 2030*',
        '',
        'Para one',
        'continues',
        '',
        '* item',
        '* item two',
        '',
        '## Section',
        '',
        '### Sub',
        '',
        '---',
        ''
      ].join('\n')
    )
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'quote',
      'paragraph',
      'paragraph',
      'list',
      'heading',
      'heading',
      'rule'
    ])
    expect(blocks[0]).toEqual({
      kind: 'heading',
      level: 1,
      id: 'title',
      children: [{ kind: 'text', text: 'Title' }]
    })
    expect(blocks[1]).toEqual({
      kind: 'quote',
      children: [{ kind: 'text', text: 'Quoted more' }]
    })
    expect(blocks[2]).toEqual({
      kind: 'paragraph',
      children: [
        { kind: 'em', children: [{ kind: 'text', text: 'Last updated: 2030' }] }
      ]
    })
    expect(blocks[3]).toEqual({
      kind: 'paragraph',
      children: [{ kind: 'text', text: 'Para one continues' }]
    })
    expect(blocks[4]).toEqual({
      kind: 'list',
      items: [
        [{ kind: 'text', text: 'item' }],
        [{ kind: 'text', text: 'item two' }]
      ]
    })
    expect(blocks[6]).toMatchObject({ kind: 'heading', level: 3, id: 'sub' })
  })
})
