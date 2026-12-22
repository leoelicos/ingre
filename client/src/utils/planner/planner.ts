/*
 * The meal planning calendar's state (A.13): pure helpers and a reducer. A plan entry puts a
 * library recipe on a calendar day ("YYYY-MM-DD", no time zone). Signed out, the plan is kept
 * on the device with this reducer; signed in, the server keeps it (usePlanner).
 */
export interface PlanEntry {
  readonly id: string
  readonly day: string
  readonly libraryId: string
}

export const PLAN_KEY = 'ingre.planner'

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** A date as its local calendar day, "YYYY-MM-DD". */
export const isoDay = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')

const atNoon = (day: string): Date => new Date(`${day}T12:00:00`)

/** A day moved by whole days (negative goes back). */
export const addDays = (day: string, days: number): string => {
  const date = atNoon(day)
  date.setDate(date.getDate() + days)
  return isoDay(date)
}

/** The Monday of the week a day falls in. */
export const mondayOf = (day: string): string =>
  addDays(day, -((atNoon(day).getDay() + 6) % 7))

/** The seven days of the week starting on `monday`. */
export const weekDays = (monday: string): string[] =>
  Array.from({ length: 7 }, (_, offset) => addDays(monday, offset))

export type PlanAction =
  | {
      readonly type: 'add'
      readonly id: string
      readonly day: string
      readonly libraryId: string
    }
  | { readonly type: 'move'; readonly id: string; readonly day: string }
  | { readonly type: 'remove'; readonly id: string }

/** The plan after an action. A recipe appears once per day: a clash keeps the one already there. */
export const planReducer = (
  state: readonly PlanEntry[],
  action: PlanAction
): readonly PlanEntry[] => {
  if (action.type === 'remove')
    return state.filter((entry) => entry.id !== action.id)
  if (action.type === 'add')
    return state.some(
      (entry) =>
        entry.day === action.day && entry.libraryId === action.libraryId
    )
      ? state
      : [
          ...state,
          { id: action.id, day: action.day, libraryId: action.libraryId }
        ]
  const moving = state.find((entry) => entry.id === action.id)
  if (moving === undefined || moving.day === action.day) return state
  const clash = state.some(
    (entry) => entry.day === action.day && entry.libraryId === moving.libraryId
  )
  return clash
    ? state.filter((entry) => entry.id !== action.id)
    : state.map((entry) =>
        entry.id === action.id ? { ...entry, day: action.day } : entry
      )
}

const parseEntry = (value: unknown): PlanEntry[] => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return []
  const { id, day, libraryId } = value as Record<string, unknown>
  return typeof id === 'string' &&
    typeof day === 'string' &&
    DAY.test(day) &&
    typeof libraryId === 'string' &&
    libraryId !== ''
    ? [{ id, day, libraryId }]
    : []
}

/** Stored plan entries; malformed ones are dropped. */
export const parsePlan = (value: unknown): PlanEntry[] | null =>
  Array.isArray(value) ? value.flatMap(parseEntry) : null
