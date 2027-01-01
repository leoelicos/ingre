import type { FC, ReactNode } from 'react'

/** Editorial section header: flat on the canvas with a 1px hairline bottom divider. */
const HEADER_BASE =
  'flex min-h-[48px] w-full items-center justify-between gap-3 border-b border-hairline px-0 py-2 text-left text-text'

/** Flat header row — no outer box or shadow. */
export const HEADER_ROW = HEADER_BASE

/** Header row class (flat in both raised and standard sections). */
export const headerRowClass = (flat: boolean): string =>
  flat ? HEADER_BASE : HEADER_ROW

const SECTION = 'flex min-w-0 flex-col gap-3'

/**
 * Editorial workspace section: renders directly onto --bg-canvas on mobile (< 576px) with zero
 * outer border, shadow, or contrasting box.
 */
export const RAISED_SECTION = SECTION

export const sectionClass = (raised: boolean): string =>
  raised ? RAISED_SECTION : SECTION

/**
 * A pinned heading (#192: Ingredients) stays at the top of the screen while its section
 * scrolls under it: the page's background and a z-index keep the content from showing through.
 */
export const headingClass = (sticky: boolean): string =>
  sticky
    ? 'sticky top-0 z-10 m-0 min-w-0 bg-bg py-1 focus-visible:focus-ring'
    : 'm-0 min-w-0 focus-visible:focus-ring'

/** The title's id: the section and its heading are named by the title alone, not the summary. */
export const titleId = (headingId: string): string => `${headingId}-title`

/**
 * A section's header: editorial serif heading with its title on the left and a metadata summary.
 */
export const HeaderRow: FC<{
  headingId: string
  title: string
  summary: string
  /** true inside a raised section */
  flat: boolean
  sticky: boolean
  /** a quiet action at the end of the header row, e.g. "Add recipe" */
  action?: ReactNode
}> = ({ headingId, title, summary, flat, sticky, action }) => (
  <h2
    id={headingId}
    aria-labelledby={titleId(headingId)}
    tabIndex={-1}
    className={headingClass(sticky)}
  >
    <span className={headerRowClass(flat)}>
      <span className="flex min-w-0 flex-col">
        <span
          id={titleId(headingId)}
          className="truncate font-serif text-2xl font-medium tracking-[-0.01em] text-text"
        >
          {title}
        </span>
        {summary !== '' && (
          <span className="font-sans text-sm font-normal tabular-nums text-text-secondary">
            {summary}
          </span>
        )}
      </span>
      {action}
    </span>
  </h2>
)

/** A section's heading id, so focus and Scroll to top can find it. */
export const headingId = (id: string): string => `${id}-heading`

/**
 * A page section (#179, #181, #192): one workspace, no accordions; both sections always show
 * their content.
 */
export const Section: FC<{
  id: string
  title: string
  /** short text in the header row, e.g. "3 recipes" */
  summary: string
  /** retained for caller compatibility; renders flat onto --bg-canvas */
  raised?: boolean
  /** the header stays pinned at the top while the section scrolls (Ingredients) */
  sticky?: boolean
  className?: string
  /** a quiet action at the end of the header row */
  action?: ReactNode
  children: ReactNode
}> = ({
  id,
  title,
  summary,
  raised = false,
  sticky = false,
  className = '',
  action,
  children
}) => (
  <section
    id={id}
    aria-labelledby={titleId(headingId(id))}
    className={`${sectionClass(raised)} ${className}`}
  >
    <HeaderRow
      headingId={headingId(id)}
      title={title}
      summary={summary}
      flat={raised}
      sticky={sticky}
      action={action}
    />
    <div className="py-1">{children}</div>
  </section>
)
