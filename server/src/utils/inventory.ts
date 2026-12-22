/*
 * B.12: what an inventory item may hold. One place checks it, so the datasource and the
 * resolvers agree. Text is trimmed; blank optional text becomes null.
 */
import { z } from 'zod'
import { InvalidInputError } from '../errors'

/** The most items one addInventoryItems call may carry. */
export const MAX_INVENTORY_BATCH = 100
const MAX_TEXT = 200

const text = z.string().trim().max(MAX_TEXT)
const optionalText = text
  .nullish()
  .transform((value) => (value === undefined || value === '' ? null : value))

/** A real calendar day as YYYY-MM-DD (not a time, not 2026-02-30). */
const isCalendarDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`)
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value)
  )
}

const itemSchema = z.object({
  name: text.min(1),
  ingredientId: optionalText,
  quantity: z.number().finite().positive(),
  unit: optionalText,
  expiresAt: z
    .string()
    .refine(isCalendarDay)
    .nullish()
    .transform((value) => value ?? null),
  location: optionalText
})

/** An inventory item as stored: every optional field is null when unset. */
export type InventoryItemFields = z.output<typeof itemSchema>

/** Checks an item from the API (or a device Extra) and fills the optional fields. */
export const parseInventoryItem = (input: unknown): InventoryItemFields => {
  const parsed = itemSchema.safeParse(input)
  if (!parsed.success) throw new InvalidInputError('Invalid inventory item')
  return parsed.data
}
