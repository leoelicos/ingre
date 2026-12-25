import type { FC } from 'react'
import { useState } from 'react'
import { translate } from '../../i18n'
import { catalogue } from '../../utils/library/recipeLibrary'
import type { PantryItem } from '../../utils/pantry/expiry'
import {
  EXPIRY_ALERT_DAYS,
  expiringSoon,
  expiryBadge,
  isoDay,
  usePantry
} from '../../utils/pantry/expiry'
import { ROW_HEADING } from './RecipeRows'

const FIELD =
  'h-11 rounded-control border border-border bg-surface px-2 text-text focus-visible:focus-ring'
const BUTTON =
  'min-h-[44px] rounded-control border border-border bg-transparent px-3 text-text focus-visible:focus-ring'

/** The badge's words: "Expired", "Expires today", "Expires tomorrow", "Expires in 3 days". */
const badgeText = (item: PantryItem, today: string): string | null => {
  const badge = expiryBadge(item, today)
  if (badge === null) return null
  if (badge.key === 'pantry.badge.expired')
    return translate('pantry.badge.expired')
  if (badge.key === 'pantry.badge.today') return translate('pantry.badge.today')
  if (badge.key === 'pantry.badge.tomorrow')
    return translate('pantry.badge.tomorrow')
  return translate('pantry.badge.days', { count: badge.days })
}

/**
 * The pantry with expiry dates (A.6), behind the `expiry` flag: a banner for what expires
 * within 3 days, then the items, each with a badge when it is one of them.
 */
export const ExpiryPantry: FC<{ today?: string }> = ({
  today = isoDay(new Date())
}) => {
  const [items, update] = usePantry()
  const [ingredientId, setIngredientId] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const soon = expiringSoon(items, today)
  const add = () => {
    const found = catalogue.find((item) => item.id === ingredientId)
    if (found === undefined) return
    const added: PantryItem = {
      id: Math.random().toString(36).slice(2),
      ingredientId: found.id,
      name: found.name,
      expiresAt: expiresAt === '' ? null : expiresAt
    }
    update((previous) => [...previous, added])
    setIngredientId('')
    setExpiresAt('')
  }
  return (
    <section
      aria-label={translate('pantry.title')}
      className="flex flex-col gap-3"
    >
      <h2 className={ROW_HEADING}>{translate('pantry.title')}</h2>
      {soon.length > 0 && (
        <p
          role="alert"
          className="m-0 rounded-card border border-border bg-chip-active px-3 py-2 text-sm font-semibold"
        >
          {translate('pantry.alert', {
            count: soon.length,
            days: EXPIRY_ALERT_DAYS,
            names: soon.map((item) => item.name).join(', ')
          })}
        </p>
      )}
      {items.length === 0 ? (
        <p className="m-0 text-sm">{translate('pantry.empty')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="font-semibold">{item.name}</span>
              <span className="text-sm">{item.expiresAt}</span>
              {badgeText(item, today) !== null && (
                <span className="rounded-pill border border-border px-2 py-0.5 text-xs font-semibold">
                  {badgeText(item, today)}
                </span>
              )}
              <button
                type="button"
                className={BUTTON}
                aria-label={translate('pantry.remove', { name: item.name })}
                onClick={() =>
                  update((previous) => previous.filter((p) => p.id !== item.id))
                }
              >
                {translate('pantry.removeShort')}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          {translate('pantry.ingredient')}
          <select
            className={FIELD}
            value={ingredientId}
            onChange={(e) => setIngredientId(e.target.value)}
          >
            <option value="" />
            {catalogue.map((item) => (
              <option
                key={item.id}
                value={item.id}
              >
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {translate('pantry.useBy')}
          <input
            type="date"
            className={FIELD}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </label>
        {/* On a phone the button takes its own line on the left, so the floating
            "+ Pantry Item" button in the bottom-right corner never covers it. */}
        <div className="basis-full desk:basis-auto">
          <button
            type="button"
            className={BUTTON}
            onClick={add}
          >
            {translate('pantry.add')}
          </button>
        </div>
      </div>
    </section>
  )
}
