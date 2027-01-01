import type { FC } from 'react'
import { Button } from 'react-aria-components'

/**
 * A quiet tertiary text button in a section header ("Add recipe", "Add pantry item"), in place
 * of the old floating + button. No fill or border; at least 44x44; a visible focus ring. It
 * sits in the header's flow, so it never covers content, and stays put with a pinned header.
 */
const SECTION_ACTION =
  'inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-control border-0 bg-transparent px-2 font-sans text-sm font-semibold text-primary underline decoration-1 underline-offset-[3px] data-[pressed]:opacity-80 data-[focus-visible]:focus-ring'

export const SectionAction: FC<{
  label: string
  onPress: () => void
}> = ({ label, onPress }) => (
  <Button
    aria-haspopup="dialog"
    onPress={onPress}
    className={SECTION_ACTION}
  >
    {label}
  </Button>
)
