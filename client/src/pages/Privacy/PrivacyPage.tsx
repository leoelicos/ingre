import type { FC, ReactNode } from 'react'
import { Fragment, useEffect } from 'react'
import { PageMain } from '../../components/SkipLink'
import { useT } from '../../i18n'
import { changeTitle } from '../../utils/changeTitle'
import { parseMarkdown, type Block, type Inline } from './markdown'
import policy from './privacyPolicy.md?raw'

const LINK = 'rounded-control text-primary underline focus-visible:focus-ring'

const renderInline = (nodes: readonly Inline[]): ReactNode =>
  nodes.map((node, index) => {
    switch (node.kind) {
      case 'text':
        return <Fragment key={index}>{node.text}</Fragment>
      case 'code':
        return <code key={index}>{node.text}</code>
      case 'strong':
        return <strong key={index}>{renderInline(node.children)}</strong>
      case 'em':
        return <em key={index}>{renderInline(node.children)}</em>
      case 'link': {
        const external = /^https?:/.test(node.href)
        return (
          <a
            key={index}
            href={node.href}
            className={LINK}
            {...(external ? { rel: 'noreferrer' } : {})}
          >
            {renderInline(node.children)}
          </a>
        )
      }
    }
  })

const HEADINGS = {
  1: 'm-0 text-2xl font-semibold text-text',
  2: 'm-0 mt-4 text-xl font-semibold text-text',
  3: 'm-0 text-lg font-semibold text-text'
} as const

const renderBlock = (block: Block, index: number): ReactNode => {
  switch (block.kind) {
    case 'heading': {
      const Tag = ('h' + block.level) as 'h1' | 'h2' | 'h3'
      return (
        <Tag
          key={index}
          id={block.id}
          className={HEADINGS[block.level]}
        >
          {renderInline(block.children)}
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p
          key={index}
          className="m-0 text-text"
        >
          {renderInline(block.children)}
        </p>
      )
    case 'quote':
      return (
        <blockquote
          key={index}
          className="m-0 rounded-card border-l-4 border-border bg-surface p-4 text-text"
        >
          {renderInline(block.children)}
        </blockquote>
      )
    case 'list':
      return (
        <ul
          key={index}
          className="m-0 flex flex-col gap-1 pl-6 text-text"
        >
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      )
    case 'rule':
      return (
        <hr
          key={index}
          className="border-border"
        />
      )
  }
}

/** The policy's blocks, parsed once. */
export const POLICY_BLOCKS: readonly Block[] = parseMarkdown(policy)

/**
 * D.17: the public /privacy page. Always available, with no sign-in and no feature flag, so the
 * app stores have a public privacy URL. It shows docs/PRIVACY_POLICY.md as it is, draft notice
 * and placeholders included.
 */
export const PrivacyPage: FC = () => {
  const t = useT()
  useEffect(() => changeTitle(t('privacy.title')), [t])
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-4 px-gutter pb-8 pt-4">
      {POLICY_BLOCKS.map(renderBlock)}
    </PageMain>
  )
}
