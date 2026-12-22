import { useStored } from '../storage/useStored'

/*
 * The expiry-aware pantry (A.6): what is at home and when it goes off. Client-side only, in
 * localStorage. `expiresAt` is a calendar day "YYYY-MM-DD" with no time zone, the same shape
 * as B.12's `inventory_items.expires_at`, so the two can be joined later.
 */
export const PANTRY_KEY = 'ingre.pantry'
/** Items expiring in this many days or fewer (or already expired) are alerts. */
export const EXPIRY_ALERT_DAYS = 3

export interface PantryItem {
  id: string
  /** catalogue id */
  ingredientId: string | null
  name: string
  /** "YYYY-MM-DD", or null when no date was given */
  expiresAt: string | null
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** A date as its local calendar day, "YYYY-MM-DD". */
export const isoDay = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')

const dayNumber = (day: string): number => {
  const [year, month, date] = day.split('-').map(Number) as [
    number,
    number,
    number
  ]
  return Date.UTC(year, month - 1, date) / 86_400_000
}

/** Whole calendar days from `today` to `day`: 0 is today, negative is past. */
export const daysUntil = (day: string, today: string): number =>
  dayNumber(day) - dayNumber(today)

/** The alert query: dated items expiring within `days` days (expired ones too), soonest first. */
export const expiringSoon = (
  items: readonly PantryItem[],
  today: string,
  days: number = EXPIRY_ALERT_DAYS
): PantryItem[] =>
  items
    .flatMap((item) =>
      item.expiresAt === null
        ? []
        : [{ item, left: daysUntil(item.expiresAt, today) }]
    )
    .filter(({ left }) => left <= days)
    .sort((a, b) => a.left - b.left)
    .map(({ item }) => item)

export type BadgeKey =
  | 'pantry.badge.expired'
  | 'pantry.badge.today'
  | 'pantry.badge.tomorrow'
  | 'pantry.badge.days'

/** The badge an item wears: how soon it expires, or null when it is not an alert. */
export const expiryBadge = (
  item: PantryItem,
  today: string
): { key: BadgeKey; days: number } | null => {
  if (item.expiresAt === null) return null
  const days = daysUntil(item.expiresAt, today)
  if (days > EXPIRY_ALERT_DAYS) return null
  if (days < 0) return { key: 'pantry.badge.expired', days }
  if (days === 0) return { key: 'pantry.badge.today', days }
  if (days === 1) return { key: 'pantry.badge.tomorrow', days }
  return { key: 'pantry.badge.days', days }
}

const parseItem = (value: unknown): PantryItem[] => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return []
  const { id, ingredientId, name, expiresAt } = value as Record<string, unknown>
  return typeof id === 'string' &&
    typeof name === 'string' &&
    (typeof ingredientId === 'string' || ingredientId === null) &&
    (expiresAt === null ||
      (typeof expiresAt === 'string' && DAY.test(expiresAt)))
    ? [{ id, ingredientId, name, expiresAt }]
    : []
}

/** Stored pantry items; malformed entries are dropped. */
export const parsePantry = (value: unknown): PantryItem[] | null =>
  Array.isArray(value) ? value.flatMap(parseItem) : null

export const usePantry = () =>
  useStored<PantryItem[]>(PANTRY_KEY, parsePantry, [])
