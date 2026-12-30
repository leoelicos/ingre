import { translate, useT } from '../../i18n'
import type { FC, ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button, ToggleButton } from 'react-aria-components'
import { Link } from 'react-router-dom'
import { MOTION } from '../../components/Collapse'
import { RecipeFullScreen } from '../../components/RecipeView/RecipeViewFrame'
import { splitTitle } from '../../components/recipeTitle'
import type { LibraryRecipe } from '../../types/library'
import type { CopyLine } from '../../utils/balance/copies'
import type { SwipeRule } from '../../utils/gestures/swipe'
import { useSwipe } from '../../utils/gestures/swipe'
import { useFlag } from '../../utils/flags/useFlag'
import { linesAllergens } from '../../utils/guests/guests'
import { GuestFlag } from './GuestFlag'
import { IngredientNames } from './IngredientNames'

/** What every row shares: picks, and what its full-screen view shows. */
export interface RowControls {
  readonly pickedIds: ReadonlySet<string>
  readonly onTogglePicked: (recipe: LibraryRecipe) => void
  /** called when a recipe's full-screen view opens (Explore counts it as a view) */
  readonly onView?: (id: string) => void
  /** Explore's rows open with a "See recipe" button; list rows with a chevron (#181) */
  readonly seeRecipe: boolean
  /** Recipes' rows are recessed into the raised section; Explore's stay raised until picked */
  readonly recessed: boolean
  /** Recipes' rows (#192): a sideways scrolling row of cards below 576px, a column from there */
  readonly carousel: boolean
  /** phone cards only: names on one scrolling row, so a card does not fill the screen */
  readonly namesScroll: boolean
  /** how a row is swiped away, or null where rows can't be (Explore) */
  readonly swipe: RowSwipe | null
}

/** Swiping a row away (#192): which way, and what it does (takes the recipe off the list). */
export interface RowSwipe {
  readonly rule: SwipeRule
  readonly onSwipe: (recipe: LibraryRecipe) => void
}

/** A row: its recipe and what it shows open, the original in Explore or the copy in Recipes (#182). */
export interface Row {
  readonly recipe: LibraryRecipe
  /** the ingredients it uses, named under the title while the row is closed (#191) */
  readonly lines: readonly CopyLine[]
  readonly details: (title: string) => ReactNode
  /** what a suggestion adds under the ingredients, open or closed (#204) */
  readonly note?: ReactNode
  /** ingredient ids to outline in the closed row: the missing ones, by the dial (#206) */
  readonly flagged?: ReadonlySet<string>
}

export const ROW_HEADING =
  'm-0 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-secondary'

/** A picked row has a primary border (at least 3:1 on the page) as well as its check mark. */
export const rowBorder = (picked: boolean): string =>
  picked ? 'border-b border-hairline' : 'border-b border-hairline'

/**
 * A row's depth. In Recipes it is recessed into the raised section, with no fill and a
 * tighter shadow than the section's. In Explore it is raised, and pressed in once picked.
 */
export const rowDepth = (picked: boolean, recessed: boolean): string => {
  if (recessed) return 'bg-transparent'
  return picked ? 'bg-transparent' : 'bg-transparent'
}

const rowClass = (picked: boolean, recessed: boolean): string =>
  `grid grid-cols-[1fr_auto] content-start transition-colors ${MOTION} ${rowBorder(
    picked
  )} ${rowDepth(picked, recessed)}`

/**
 * A card in the mobile row. Most of the screen wide, so the next one peeks in, and never
 * taller than the space above the FAB (the page chrome and the FAB take the rest), so one
 * card cannot fill the screen and sit under it. From 576px it is just a row in the column.
 */
export const CAROUSEL_CARD =
  'w-[85%] max-w-sm shrink-0 snap-start max-h-[calc(100dvh-22rem)] overflow-y-auto desk:max-h-none desk:w-auto desk:max-w-none desk:overflow-visible'

/**
 * What a swipe may claim from the browser: a card swiped up keeps the row's sideways scroll,
 * a row swiped left keeps the page's scroll; nothing while it can't be swiped.
 */
export const touchClass = (
  swipe: RowSwipe | null,
  enabled: boolean
): string => {
  if (swipe === null || !enabled) return ''
  return swipe.rule.axis === 'y'
    ? 'touch-pan-x select-none'
    : 'touch-pan-y select-none'
}

/** The rows: a single column, or (#192, Recipes) a snapping sideways row below 576px. */
export const rowsClass = (carousel: boolean): string =>
  carousel
    ? 'm-0 flex list-none snap-x snap-mandatory scroll-px-2 gap-3 overflow-x-auto py-1 desk:grid desk:grid-cols-1 desk:gap-0 desk:overflow-visible desk:p-0'
    : 'm-0 grid list-none grid-cols-1 gap-0 p-0'

/** What a row's drag gives it: pointer handlers, how far it has moved, and drag-or-press. */
export type RowDrag = Pick<
  ReturnType<typeof useSwipe>,
  'offset' | 'transform' | 'wasDrag'
> & {
  readonly handlers: Partial<ReturnType<typeof useSwipe>['handlers']>
}

/** A row that can't be swiped (Explore): no handlers, never moved, every press a press. */
export const NO_DRAG: RowDrag = {
  handlers: {},
  offset: 0,
  transform: '',
  wasDrag: () => false
}

/** A row fades as it is dragged away, never quite out. */
export const dragOpacity = (offset: number): string =>
  offset === 0 ? '' : String(Math.max(0.3, 1 - offset / 300))

/** The tick in a circle: filled once picked, an empty ring (3:1 against the row) before. */
/** Compact square recipe thumbnail (48x48 mobile / 56x56 desktop, 4px radius, object-cover). */
const RecipeThumbnail: FC<{ id: string }> = ({ id }) => (
  <span
    aria-hidden="true"
    data-testid="recipe-thumbnail"
    className="inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-control bg-highlight desk:h-14 desk:w-14"
  >
    <img
      src={`/recipes/${id}.svg`}
      alt=""
      width={56}
      height={56}
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover"
    />
  </span>
)

const CheckMark: FC<{ picked: boolean }> = ({ picked }) => (
  <span
    aria-hidden="true"
    data-testid="row-check"
    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill border-2 text-sm font-bold ${
      picked
        ? 'border-primary bg-primary text-on-primary'
        : 'border-text-secondary'
    }`}
  >
    {picked ? '✓' : ''}
  </span>
)

/**
 * True once the row has been opened: details are built on first open (not for every row up
 * front) and then kept, so closing still animates.
 */
export const useShownOnce = (open: boolean): boolean => {
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  return shown || open
}

/**
 * One recipe row (#179): one tap anywhere selects or unselects it (a toggle button, so
 * VoiceOver reads "selected"); the "See recipe" button or chevron opens its details in a full-screen view. No Add button.
 * Closed, a row shows its name and every ingredient as a read-only chip (#191); open, the
 * editable chips replace them. Never a key-ingredient preview or badges.
 */
export const RecipeRow: FC<{
  row: Row
  controls: RowControls
}> = ({ row, controls }) =>
  controls.swipe === null ? (
    <RowCard
      row={row}
      controls={controls}
      drag={NO_DRAG}
    />
  ) : (
    <SwipeRow
      row={row}
      controls={controls}
      swipe={controls.swipe}
    />
  )

/** A row that can be swiped away (#192), while it is closed. */
const SwipeRow: FC<{
  row: Row
  controls: RowControls
  swipe: RowSwipe
}> = ({ row, controls, swipe }) => {
  const drag = useSwipe(swipe.rule, true, () => swipe.onSwipe(row.recipe))
  return (
    <RowCard
      row={row}
      controls={controls}
      drag={drag}
    />
  )
}

const RowCard: FC<{
  row: Row
  controls: RowControls
  drag: RowDrag
}> = ({ row, controls, drag }) => {
  const t = useT()
  const { recipe } = row
  const id = useId()
  const { title } = splitTitle(recipe.name)
  const picked = controls.pickedIds.has(recipe.id)
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  /*
   * The full-screen view is unmounted when it closes, so React Aria cannot put focus
   * back on the button that opened it. Do that here, after the view has gone.
   */
  const close = () => setOpen(false)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus()
    wasOpen.current = open
  }, [open])
  /* a recipe whose full-screen view is open is not swiped away (#192) */
  const swipeable = controls.swipe !== null && !open
  return (
    <li
      {...(open ? {} : drag.handlers)}
      data-recipe={recipe.id}
      data-swipeable={swipeable}
      style={{
        transform: drag.transform,
        opacity: dragOpacity(drag.offset)
      }}
      className={`${rowClass(picked, controls.recessed)} ${
        controls.carousel ? CAROUSEL_CARD : ''
      } ${touchClass(controls.swipe, swipeable)}`}
    >
      <ToggleButton
        isSelected={picked}
        onChange={() => {
          if (!drag.wasDrag()) controls.onTogglePicked(recipe)
        }}
        aria-labelledby={`${id}-title`}
        className="flex min-h-[44px] items-center gap-3 rounded-control py-3 pr-2 text-left data-[focus-visible]:focus-ring"
      >
        <CheckMark picked={picked} />
        <RecipeThumbnail id={recipe.id} />
        <span
          id={`${id}-title`}
          className="min-w-0 font-serif text-xl font-medium leading-snug tracking-[-0.01em] text-text"
        >
          {title}
        </span>
      </ToggleButton>
      <Button
        ref={opener}
        aria-label={
          controls.seeRecipe
            ? t('row.seeRecipeLabel', { title })
            : t('row.details', { title })
        }
        aria-haspopup="dialog"
        onPress={() => {
          controls.onView?.(recipe.id)
          setOpen(true)
        }}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-control px-2 py-3 font-sans text-sm font-medium text-text-secondary data-[focus-visible]:focus-ring"
      >
        {controls.seeRecipe && <span>{t('row.seeRecipe')}</span>}
        <span
          aria-hidden="true"
          className="text-lg leading-none"
        >
          ⤢
        </span>
      </Button>
      <IngredientNames
        lines={row.lines}
        title={title}
        scroll={controls.namesScroll}
        flagged={row.flagged}
      />
      <GuestFlag
        tags={linesAllergens(row.lines)}
        className="col-span-2 mb-3 ml-[4.5rem] mr-3 desk:ml-[5rem]"
      />
      {row.note}
      {open && (
        <RecipeFullScreen
          recipeId={recipe.id}
          title={title}
          isOpen={open}
          onClose={close}
        >
          <div className="flex flex-col gap-4 text-text">
            {row.details(title)}
          </div>
        </RecipeFullScreen>
      )}
    </li>
  )
}

/** The recipe rows: a single-column grid of rows, or the mobile row of cards (#192). */
export const RecipeRows: FC<{
  rows: readonly Row[]
  controls: RowControls
}> = ({ rows, controls }) => (
  <ul className={rowsClass(controls.carousel)}>
    {rows.map((row) => (
      <RecipeRow
        key={row.recipe.id}
        row={row}
        controls={controls}
      />
    ))}
  </ul>
)

/** The method steps, and (behind the cookmode flag, A.2) the way into cook mode. */
export const Method: FC<{ recipe: LibraryRecipe }> = ({ recipe }) => {
  const cookMode = useFlag('cookmode')
  return (
    <div>
      <h3 className={ROW_HEADING}>{translate('row.method')}</h3>
      {cookMode && (
        <Link
          to={'/cook/' + recipe.id}
          className="inline-flex min-h-[44px] items-center font-semibold text-text underline focus-visible:focus-ring"
        >
          {translate('cook.open')}
        </Link>
      )}
      <ol className="m-0 pl-5">
        {recipe.method.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

/** The notes under the method; nothing when there are none. */
export const Notes: FC<{ notes: readonly string[] }> = ({ notes }) =>
  notes.length === 0 ? null : (
    <div>
      <h3 className={ROW_HEADING}>{translate('row.notes')}</h3>
      {notes.map((note) => (
        <p
          key={note}
          className="m-0 text-sm"
        >
          {note}
        </p>
      ))}
    </div>
  )
