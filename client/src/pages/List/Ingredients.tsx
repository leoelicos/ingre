import { formatIngredientCount, translate, useT } from '../../i18n'
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import type { LibraryIngredient } from '../../types/library'
import { capitaliseFirst } from '../../utils/capitaliseFirst'
import { HygieneNotes } from '../../components/HygieneNotes'
import { ExportMenu } from './CartExport'
import { useFlag } from '../../utils/flags/useFlag'
import { focusById } from '../../utils/focus'
import type { Chip } from '../../utils/chips/chips'
import { groupChips } from '../../utils/chips/chips'
import type { ChipsState } from '../../utils/chips/useChips'
import type { ChipFilter } from '../../utils/filters/filters'
import {
  INGREDIENT_STATUSES,
  NO_CHIP_FILTER,
  chipFilterOn,
  chipMatches
} from '../../utils/filters/filters'
import type { ChipView } from './Chips'
import { useJustAdded } from '../../utils/motion/justAdded'
import { useMicro } from '../../utils/motion/micro'
import { ChipGroups } from './Chips'
import type { SourceActions } from './ChipDetails'
import {
  CategoryField,
  ChipAllergens,
  RemoveQuestion,
  SourceFields,
  TotalLine
} from './ChipDetails'
import type { ChipScope } from './chipText'
import {
  EXTRA_SCOPE,
  INGREDIENTS_SCOPE,
  chipAmount,
  chipCategoryId,
  chipChevronId,
  sourceFieldId
} from './chipText'
import {
  ACTION_BUTTON,
  ActionsRow,
  ChipFilterPanel,
  FilterButton,
  HiddenNote
} from './Filters'
import { Section, headingId } from './Section'
import { SectionAction } from './SectionAction'
import { sheetCloseId } from '../../components/Sheet'
import type { FocusTarget } from './usePanel'
import { useFocusAfterRender, usePanel } from './usePanel'

export const INGREDIENTS_ID = 'ingredients'
export const INGREDIENTS_HEADING_ID = headingId(INGREDIENTS_ID)
/** The Extra sheet (#192), opened from "Add pantry item" in the Ingredients header. */
export const EXTRA_SHEET_ID = 'extra-sheet'

/** Shown when there are no chips yet. */
export const noChipsHint = (): string => translate('ingredients.empty')

/** The question before Refresh (#182, answer 35). */
export const refreshQuestion = (): string =>
  translate('ingredients.refreshQuestion')

/** "5 ingredients, 2 crossed off" */
export const ingredientsSummary = (
  chips: readonly { crossed: boolean }[]
): string => {
  const crossed = chips.filter((chip) => chip.crossed).length
  const items = formatIngredientCount(chips.length)
  return crossed === 0
    ? items
    : translate('ingredients.summaryCrossed', { items, count: crossed })
}

/** Count of ticked filter values, for the Filter button. */
export const chipFilterCount = (filter: ChipFilter): number =>
  filter.sections.size + filter.statuses.size

/**
 * Where focus goes once a chip has left this scope altogether: the Extra sheet's close button
 * inside the sheet (focus stays trapped there), the Ingredients heading on the page (#192).
 */
export const lastFocus = (scope: ChipScope): string =>
  scope === EXTRA_SCOPE ? sheetCloseId(EXTRA_SHEET_ID) : INGREDIENTS_HEADING_ID

/**
 * What a chip's boxes do (#182): recipe boxes change that recipe's copy, the Extra box the
 * shared Extra amount. After a removal focus goes to the box, or on when it has gone.
 */
export const sourceActions = (
  list: ChipsState,
  chip: Chip,
  scope: ChipScope,
  focusAfterRender: (target: FocusTarget) => void
): SourceActions => ({
  onAmount: (source, value) => {
    if (source.kind === 'extra') list.setExtra(chip.id, Math.round(value))
    else list.setAmount(source.recipeId, chip.id, value)
  },
  onRemove: (source) => {
    if (source.kind === 'extra') {
      list.removeExtra(chip.id)
      focusAfterRender({
        kind: 'first',
        ids: [
          chipChevronId(chip.id, scope),
          chipChevronId(chip.id),
          lastFocus(scope)
        ]
      })
      return
    }
    list.setAmount(source.recipeId, chip.id, 0)
    focusAfterRender({
      kind: 'first',
      ids: [sourceFieldId(chip.id, source.recipeId, scope)]
    })
  }
})

/**
 * Everything the Ingredients section shares with the Explore and Extra sheets (#181, #182,
 * #192): the open chip panel, the filter, and adding a catalogue item (from an Explore result
 * or Extra's category tabs). It goes into Extra at 1; one already in Extra stays as it is.
 */
export const useIngredients = (list: ChipsState) => {
  const { panel } = usePanel()
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<ChipFilter>(NO_CHIP_FILTER)
  const focusAfterRender = useFocusAfterRender()
  const add = (item: LibraryIngredient): void => {
    const name = capitaliseFirst(item.name)
    const inExtra = list.extraChips.some((chip) => chip.id === item.id)
    list.addExtra(item)
    setMessage(
      translate(inExtra ? 'ingredients.alreadyExtra' : 'ingredients.added', {
        name
      })
    )
  }
  return {
    list,
    panel,
    message,
    filter,
    setFilter,
    focusAfterRender,
    add
  }
}

export type IngredientsState = ReturnType<typeof useIngredients>

/** The view shared by Ingredients and Extra chips: the same panel everywhere (#182). */
export const chipView = (
  state: IngredientsState,
  scope: ChipScope,
  panel: ChipView['panel'],
  amountOf: (chip: Chip) => string
): ChipView => {
  const { list, focusAfterRender } = state
  return {
    scope,
    amountOf,
    onToggle: list.toggleCrossed,
    panel,
    details: (chip) => (
      <>
        <div className="flex flex-col gap-2">
          <h4 className="m-0 text-sm font-semibold">
            {translate('ingredients.usedIn')}
          </h4>
          <SourceFields
            chip={chip}
            scope={scope}
            actions={sourceActions(list, chip, scope, focusAfterRender)}
          />
        </div>
        <TotalLine chip={chip} />
        <ChipAllergens chip={chip} />
        <HygieneNotes chips={[chip]} />
        <CategoryField
          chip={chip}
          scope={scope}
          onCategory={list.setCategory}
          onSortNow={(id) => {
            list.sort()
            focusAfterRender({ kind: 'checked', id: chipCategoryId(id, scope) })
          }}
        />
      </>
    )
  }
}

/** Refresh (#182): an inline question, then every copy goes back to its original. */
const RefreshQuestion: FC<{ onYes: () => void; onDone: () => void }> = ({
  onYes,
  onDone
}) => (
  <RemoveQuestion
    yesId="refresh-yes"
    question={refreshQuestion()}
    onYes={() => {
      onYes()
      onDone()
    }}
    onNo={onDone}
  />
)

const FILTER_ID = `${INGREDIENTS_ID}-filter`
export const REFRESH_ID = 'refresh'

/**
 * The Ingredients section (#179, #182, #192): actions, filter, and the chips by category, each
 * a full-width row. Its header stays pinned while the list scrolls, with "Add pantry item" at
 * its end; the section is at least a screen tall, so the header can always reach the top.
 */
export const Ingredients: FC<{
  state: IngredientsState
  /** "Add pantry item" in the header: opens the Extra sheet */
  onAdd: () => void
}> = ({ state, onAdd }) => {
  const t = useT()
  const { list, filter, setFilter } = state
  const [filterOpen, setFilterOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const exportOn = useFlag('export')
  const shown = list.chips.filter((chip) => chipMatches(chip, filter))
  const micro = useMicro()
  const justAdded = useJustAdded(list.chips.map((chip) => chip.id))
  const view = {
    ...chipView(state, INGREDIENTS_SCOPE, state.panel, chipAmount),
    ...(micro ? { justAdded } : {})
  }
  return (
    <Section
      id={INGREDIENTS_ID}
      title={t('ingredients.title')}
      summary={ingredientsSummary(list.chips)}
      sticky
      className="min-h-dvh"
      action={
        <SectionAction
          label={t('ingredients.add')}
          onPress={onAdd}
        />
      }
    >
      <div className="flex flex-col gap-4 pb-4">
        <ActionsRow label={t('ingredients.actions')}>
          <FilterButton
            panelId={FILTER_ID}
            open={filterOpen}
            active={chipFilterCount(filter)}
            onPress={() => setFilterOpen(!filterOpen)}
          />
          <Button
            onPress={list.sort}
            className={ACTION_BUTTON}
          >
            {t('ingredients.sort')}
          </Button>
          <ExportMenu
            chips={list.chips}
            exportOn={exportOn}
            triggerId={REFRESH_ID}
            onRefresh={() => setAsking(true)}
          />
        </ActionsRow>
        {asking && (
          <RefreshQuestion
            onYes={list.refresh}
            onDone={() => {
              setAsking(false)
              focusById(REFRESH_ID)
            }}
          />
        )}
        <ChipFilterPanel
          id={FILTER_ID}
          open={filterOpen}
          label={t('ingredients.filter')}
          statuses={INGREDIENT_STATUSES}
          filter={filter}
          onChange={setFilter}
        />
        <HygieneNotes chips={list.chips} />
        {list.chips.length === 0 && (
          <p className="m-0 text-text-secondary">{noChipsHint()}</p>
        )}
        {chipFilterOn(filter) && (
          <HiddenNote
            hidden={list.chips.length - shown.length}
            onClear={() => setFilter(NO_CHIP_FILTER)}
          />
        )}
        <ChipGroups
          groups={groupChips(shown)}
          view={view}
          rows
        />
      </div>
    </Section>
  )
}
