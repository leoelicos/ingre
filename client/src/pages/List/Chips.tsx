import { useT } from '../../i18n'
import type { FC, ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { Button, Checkbox } from 'react-aria-components'
import {
  COLLAPSE_INNER,
  Chevron,
  MOTION,
  collapseClass
} from '../../components/Collapse'
import {
  EDGE_TONE_CLASSES,
  TONE_CLASSES,
  sectionTone
} from '../../components/SectionTone/badgeTone'
import { IngredientPicture } from '../../components/IngredientPicture'
import { ADD_IN } from '../../utils/motion/micro'
import type { BadgeTone } from '../../components/SectionTone/tones'
import type { Chip, ChipGroup } from '../../utils/chips/chips'
import { categoryLabel } from '../../utils/chips/chips'
import type { ShopSection } from '../../utils/shopping/sections'
import { displayName } from '../../utils/shopping/shoppingList'
import type { ChipScope } from './chipText'
import { useGuestList } from '../../utils/guests/GuestsContext'
import { conflictText, conflictsOf } from '../../utils/guests/guests'
import { GUEST_OUTLINE } from './IngredientNames'
import { chipChevronId, chipLabel, chipPanelId, chipToggleId } from './chipText'

/** Which chip's panel is open, or closing (kept mounted so it can animate shut). */
export interface PanelState {
  readonly id: string | null
  readonly open: boolean
  readonly onChevron: (id: string) => void
}

/** How a set of chips is shown and what a tap does (#182: Ingredients, Extra and recipe rows). */
export interface ChipView {
  readonly scope: ChipScope
  /** chips just added to the list, which animate in (A.16, micro flag) */
  readonly justAdded?: ReadonlySet<string>
  /** the amount under the name */
  readonly amountOf: (chip: Chip) => string
  readonly onToggle: (id: string) => void
  readonly panel: PanelState
  /** the open panel's content */
  readonly details: (chip: Chip) => ReactNode
}

/** "Dairy, Eggs & Fridge" -> "chips-dairy-eggs-fridge"; scoped outside Ingredients. */
export const groupHeadingId = (section: ShopSection, scope = 'chip'): string =>
  `${scope}s-${section.toLowerCase().replace(/[^a-z]+/g, '-')}`

export const toneOf = (section: ShopSection): string =>
  TONE_CLASSES[sectionTone(section)]

/** A chip's edge colour: ink text and outline for its section, no fill. */
export const edgeToneOf = (section: ShopSection): string =>
  EDGE_TONE_CLASSES[sectionTone(section)]

export const SMALL_BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-control border border-current px-3.5 font-sans text-sm font-medium data-[focus-visible]:focus-ring data-[pressed]:opacity-80'

/**
 * The tick box drawn in the chip: ticked once crossed off. Flat (no fill or shadow) so only the
 * chip reads as raised; its outline is the chip's ink. The real checkbox is the hidden input.
 */
const ChipCheck: FC<{ crossed: boolean }> = ({ crossed }) => (
  <span
    aria-hidden="true"
    data-testid="chip-check"
    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 text-xs font-bold motion-safe:transition-colors motion-safe:duration-150 ${
      crossed ? 'border-primary text-primary' : 'border-current'
    }`}
  >
    {crossed ? '✓' : ''}
  </span>
)

/**
 * The chip itself (#181, #192): one `<label>` wrapping its checkbox, so a tap anywhere on it
 * crosses off or restores, and it is at least 44px tall. A greyed chip (removed from every
 * recipe) can't be crossed off (#182).
 */
const ChipToggle: FC<{ chip: Chip; view: ChipView; warning: string }> = ({
  chip,
  view,
  warning
}) => {
  const amount = view.amountOf(chip)
  return (
    <Checkbox
      id={chipToggleId(chip.id, view.scope)}
      isSelected={chip.crossed}
      isDisabled={chip.greyed}
      onChange={() => view.onToggle(chip.id)}
      aria-label={[chipLabel(chip, amount), warning]
        .filter((part) => part !== '')
        .join('. ')}
      className="flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-l-pill py-2 pl-3 pr-1 text-left data-[disabled]:cursor-default data-[focus-visible]:focus-ring"
    >
      <ChipCheck crossed={chip.crossed} />
      <span
        className={`flex min-w-0 flex-col leading-tight motion-safe:transition-opacity motion-safe:duration-150 ${
          chip.crossed ? 'line-through opacity-50' : 'opacity-100'
        }`}
      >
        <span className="inline-flex items-center gap-1 font-semibold">
          {chip.item !== null && <IngredientPicture id={chip.item.id} />}
          {displayName(chip)}
        </span>{' '}
        <span className="font-sans text-xs tabular-nums text-text-secondary">
          {amount}
        </span>
      </span>
    </Checkbox>
  )
}

/** What every chip shares: a pill with no fill, so it sits on whatever is behind it. */
const CHIP_BASE =
  'flex min-h-[54px] items-center gap-1 border-b border-hairline [border-bottom-color:var(--border-row-hairline)] bg-transparent py-1'

/** A chip's depth: a small raised platform that sinks in once crossed off. */
export const chipDepth = (crossed: boolean): string =>
  crossed ? 'shadow-chip-pressed' : 'shadow-chip'

/**
 * Neumorphic chip: a raised platform with no fill and no gradient. A 1px ink edge (at least
 * 3:1 on the page) outlines it, so it never relies on the shadow alone; the shadow and the gap
 * keep it apart from its neighbours. Greyed, it is flat and dashed (#182).
 */
export const chipClass = (
  chip: Pick<Chip, 'crossed' | 'section' | 'greyed'>
): string =>
  chip.greyed
    ? `${CHIP_BASE} border-dashed text-text-secondary`
    : `${CHIP_BASE} transition-colors ${MOTION} ${chipDepth(
        chip.crossed
      )} text-text`

/** The chevron: flat inside the raised chip; it turns while its panel is open. */
const CHEVRON =
  'm-0.5 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-control text-text-secondary data-[focus-visible]:focus-ring'

/** A chip and its chevron, coloured by its current category. */
const ChipItem: FC<{ chip: Chip; view: ChipView }> = ({ chip, view }) => {
  const t = useT()
  const expanded = view.panel.open && view.panel.id === chip.id
  const warning = conflictText(
    conflictsOf(chip.item?.allergens ?? [], useGuestList())
  )
  return (
    <li
      data-chip={chip.id}
      data-guest-flag={warning === '' ? undefined : 'true'}
      data-scope={view.scope}
      data-category={categoryLabel(chip.section)}
      data-greyed={chip.greyed}
      className={`${chipClass(chip)}${
        warning === '' ? '' : ` ${GUEST_OUTLINE}`
      }${view.justAdded?.has(chip.id) === true ? ' ' + ADD_IN : ''}`}
    >
      <ChipToggle
        chip={chip}
        view={view}
        warning={warning}
      />
      <Button
        id={chipChevronId(chip.id, view.scope)}
        aria-label={t('chip.details', { name: displayName(chip) })}
        aria-expanded={expanded}
        aria-controls={chipPanelId(chip.id, view.scope)}
        onPress={() => view.panel.onChevron(chip.id)}
        className={CHEVRON}
      >
        <Chevron open={expanded} />
      </Button>
    </li>
  )
}

/** The fan's colour: the chip's own, so the panel reads as coming out of that chip. */
const FAN_TONES: Readonly<Record<BadgeTone, string>> = {
  produce: 'before:bg-badge-produce-ink',
  meat: 'before:bg-badge-meat-ink',
  dairy: 'before:bg-badge-dairy-ink',
  fruit: 'before:bg-badge-fruit-ink',
  seafood: 'before:bg-badge-seafood-ink',
  deli: 'before:bg-badge-deli-ink',
  bakery: 'before:bg-badge-bakery-ink',
  pantry: 'before:bg-badge-pantry-ink',
  frozen: 'before:bg-badge-frozen-ink',
  neutral: 'before:bg-badge-neutral-ink'
}

/**
 * The fan (#181): a pseudo-element that widens from under the chip down to the panel. Its
 * place comes from CSS variables, measured from the chip, so the panel itself never moves.
 */
const FAN =
  "relative before:pointer-events-none before:absolute before:left-[var(--fan-x)] before:top-[var(--fan-top)] before:h-[var(--fan-h)] before:w-[var(--fan-w)] before:-translate-x-1/2 before:opacity-40 before:content-[''] before:[clip-path:polygon(30%_0,70%_0,100%_100%,0_100%)]"

/**
 * Where the fan goes: from the chip's bottom edge (centred on it) to the panel's top, never
 * wider than the panel, so a full-width row (#192) does not push the page sideways.
 */
export interface Fan {
  readonly x: number
  readonly top: number
  readonly height: number
  readonly width: number
}

export const fanFor = (
  chip: Pick<
    HTMLElement,
    'offsetLeft' | 'offsetTop' | 'offsetWidth' | 'offsetHeight'
  >,
  panel: Pick<HTMLElement, 'offsetLeft' | 'offsetTop' | 'offsetWidth'>
): Fan => {
  const top = chip.offsetTop + chip.offsetHeight - panel.offsetTop
  return {
    x: chip.offsetLeft + chip.offsetWidth / 2 - panel.offsetLeft,
    top,
    height: Math.max(0, -top) + 8,
    width: Math.min(chip.offsetWidth * 1.6, panel.offsetWidth)
  }
}

const setFan = (panel: HTMLElement, fan: Fan): void => {
  panel.style.setProperty('--fan-x', `${fan.x}px`)
  panel.style.setProperty('--fan-top', `${fan.top}px`)
  panel.style.setProperty('--fan-h', `${fan.height}px`)
  panel.style.setProperty('--fan-w', `${fan.width}px`)
}

/** Measures the fan when the panel opens and whenever the window resizes. */
const useFan = (chipId: string, open: boolean) => {
  const ref = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    const panel = ref.current
    const chip = panel?.previousElementSibling
    if (!open || !panel || !(chip instanceof HTMLElement)) return
    const measure = () => setFan(panel, fanFor(chip, panel))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [chipId, open])
  return ref
}

/** The chip's inline panel: pushes the chips below it down. Changes apply as they are made. */
const ChipPanel: FC<{ chip: Chip; view: ChipView }> = ({ chip, view }) => {
  const t = useT()
  const open = view.panel.open && view.panel.id === chip.id
  const ref = useFan(chip.id, open)
  return (
    <li
      ref={ref}
      id={chipPanelId(chip.id, view.scope)}
      hidden={!open}
      data-fan=""
      className={`basis-full ${FAN} ${
        FAN_TONES[sectionTone(chip.section)]
      } ${collapseClass(open)}`}
    >
      <div className={COLLAPSE_INNER}>
        <div className="p-1.5">
          <div
            role="group"
            aria-label={t('chip.details', { name: displayName(chip) })}
            className={`rounded-card border p-1 ${toneOf(chip.section)}`}
          >
            <div className="flex flex-col gap-4 rounded-control bg-surface p-3 text-text">
              {view.details(chip)}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

/**
 * Chips in a wrapping row, or one full-width row each (#192: Ingredients); the open chip's
 * panel follows it in the flow.
 */
export const chipListClass = (rows: boolean): string =>
  rows
    ? 'relative m-0 flex list-none flex-col gap-0 p-0'
    : 'relative m-0 flex list-none flex-wrap gap-2 p-0'

export const ChipList: FC<{
  chips: readonly Chip[]
  view: ChipView
  rows?: boolean
}> = ({ chips, view, rows = false }) => (
  <ul className={chipListClass(rows)}>
    {chips.flatMap((chip) => [
      <ChipItem
        key={chip.id}
        chip={chip}
        view={view}
      />,
      ...(view.panel.id === chip.id
        ? [
            <ChipPanel
              key={`${chip.id}-panel`}
              chip={chip}
              view={view}
            />
          ]
        : [])
    ])}
  </ul>
)

/** Chips under their category headings. */
export const ChipGroups: FC<{
  groups: readonly ChipGroup[]
  view: ChipView
  rows?: boolean
}> = ({ groups, view, rows = false }) => (
  <div className="flex flex-col gap-4">
    {groups.map((group) => (
      <div
        key={group.section}
        role="group"
        aria-labelledby={groupHeadingId(group.section, view.scope)}
      >
        <h3
          id={groupHeadingId(group.section, view.scope)}
          className="m-0 mb-1.5 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-secondary"
        >
          {categoryLabel(group.section)}
        </h3>
        <ChipList
          chips={group.chips}
          view={view}
          rows={rows}
        />
      </div>
    ))}
  </div>
)
