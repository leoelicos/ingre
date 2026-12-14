import type { DragEvent, FC } from 'react'
import { useState } from 'react'
import { locale, translate } from '../../i18n'
import { library } from '../../utils/library/recipeLibrary'
import type { PlanEntry } from '../../utils/planner/planner'
import {
  addDays,
  isoDay,
  mondayOf,
  weekDays
} from '../../utils/planner/planner'
import { usePlanner } from '../../utils/planner/usePlanner'
import { ROW_HEADING } from './RecipeRows'

/*
 * The meal planning calendar (A.13), behind the `planner` flag: a week of seven days, and
 * recipes dragged onto them (HTML5 drag and drop, no library). Dragging is never the only way:
 * every recipe has a "Plan for" choice and every planned meal a "Move to" choice and a remove
 * button, all native controls.
 */

/** "Wednesday 16 December" (or the Japanese equivalent). */
export const dayLabel = (day: string): string =>
  new Intl.DateTimeFormat(locale() === 'ja' ? 'ja-JP' : 'en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(new Date(`${day}T12:00:00`))

type Payload =
  | { readonly kind: 'recipe'; readonly libraryId: string }
  | { readonly kind: 'entry'; readonly id: string }

const payloadOf = (text: string): Payload | null => {
  try {
    const value: unknown = JSON.parse(text)
    const record = (value ?? {}) as Record<string, unknown>
    if (record['kind'] === 'recipe' && typeof record['libraryId'] === 'string')
      return { kind: 'recipe', libraryId: record['libraryId'] }
    if (record['kind'] === 'entry' && typeof record['id'] === 'string')
      return { kind: 'entry', id: record['id'] }
    return null
  } catch {
    return null
  }
}

const drag = (payload: Payload) => (event: DragEvent) => {
  event.dataTransfer.setData('text/plain', JSON.stringify(payload))
  event.dataTransfer.effectAllowed = 'move'
}

const nameOf = (libraryId: string): string =>
  library.find((recipe) => recipe.id === libraryId)?.name ?? libraryId

const FIELD =
  'h-11 max-w-full rounded-control border border-border bg-surface px-2 text-sm text-text focus-visible:focus-ring'
const BUTTON =
  'min-h-[44px] rounded-control border border-border bg-transparent px-3 text-text focus-visible:focus-ring'

const DayChoice: FC<{
  label: string
  days: readonly string[]
  onChoose: (day: string) => void
}> = ({ label, days, onChoose }) => (
  <select
    aria-label={label}
    className={FIELD}
    value=""
    onChange={(e) => {
      if (e.target.value !== '') onChoose(e.target.value)
    }}
  >
    <option value="">{translate('planner.choose')}</option>
    {days.map((day) => (
      <option
        key={day}
        value={day}
      >
        {dayLabel(day)}
      </option>
    ))}
  </select>
)

const Planned: FC<{
  entry: PlanEntry
  days: readonly string[]
  onMove: (day: string) => void
  onRemove: () => void
}> = ({ entry, days, onMove, onRemove }) => {
  const name = nameOf(entry.libraryId)
  return (
    <li className="flex flex-col gap-1 rounded-control border border-border p-2">
      <span
        draggable
        data-planned=""
        onDragStart={drag({ kind: 'entry', id: entry.id })}
        className="cursor-grab font-semibold"
      >
        {name}
      </span>
      <DayChoice
        label={translate('planner.move', { title: name })}
        days={days}
        onChoose={onMove}
      />
      <button
        type="button"
        className={BUTTON}
        aria-label={translate('planner.remove', {
          title: name,
          day: dayLabel(entry.day)
        })}
        onClick={onRemove}
      >
        {translate('planner.removeShort')}
      </button>
    </li>
  )
}

export const MealPlanner: FC<{ loggedIn: boolean; today?: string }> = ({
  loggedIn,
  today = isoDay(new Date())
}) => {
  const [monday, setMonday] = useState(() => mondayOf(today))
  const plan = usePlanner(loggedIn, monday)
  const days = weekDays(monday)
  const dropOn = (day: string) => (event: DragEvent) => {
    event.preventDefault()
    const payload = payloadOf(event.dataTransfer.getData('text/plain'))
    if (payload?.kind === 'recipe') plan.add(payload.libraryId, day)
    if (payload?.kind === 'entry') plan.move(payload.id, day)
  }
  return (
    <section
      aria-label={translate('planner.title')}
      className="flex flex-col gap-3"
    >
      <h2 className={ROW_HEADING}>{translate('planner.title')}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={BUTTON}
          onClick={() => setMonday(addDays(monday, -7))}
        >
          {translate('planner.previous')}
        </button>
        <span className="text-sm font-semibold">
          {translate('planner.range', {
            from: dayLabel(monday),
            to: dayLabel(addDays(monday, 6))
          })}
        </span>
        <button
          type="button"
          className={BUTTON}
          onClick={() => setMonday(addDays(monday, 7))}
        >
          {translate('planner.next')}
        </button>
      </div>
      {plan.error !== '' && (
        <p
          role="alert"
          className="m-0 text-sm font-semibold"
        >
          {plan.error}
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((day) => (
          <div
            key={day}
            role="group"
            aria-label={dayLabel(day)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={dropOn(day)}
            className="flex min-h-[7rem] flex-col gap-2 rounded-card border border-border p-2"
          >
            <h3 className="m-0 text-sm font-semibold">{dayLabel(day)}</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {plan.entries
                .filter((entry) => entry.day === day)
                .map((entry) => (
                  <Planned
                    key={entry.id}
                    entry={entry}
                    days={days}
                    onMove={(to) => plan.move(entry.id, to)}
                    onRemove={() => plan.remove(entry.id)}
                  />
                ))}
            </ul>
          </div>
        ))}
      </div>
      <h3 className={ROW_HEADING}>{translate('planner.recipes')}</h3>
      <ul
        aria-label={translate('planner.recipes')}
        className="m-0 flex list-none flex-wrap gap-2 p-0"
      >
        {library.map((recipe) => (
          <li
            key={recipe.id}
            className="flex flex-col gap-1 rounded-control border border-border p-2"
          >
            <span
              draggable
              onDragStart={drag({ kind: 'recipe', libraryId: recipe.id })}
              className="cursor-grab font-semibold"
            >
              {recipe.name}
            </span>
            <DayChoice
              label={translate('planner.plan', { title: recipe.name })}
              days={days}
              onChoose={(day) => plan.add(recipe.id, day)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
