/*
 * Retailer / delivery cart export (A.18): the shopping list as plain text or CSV, to paste or
 * upload anywhere. No retailer API. It uses the chips' own names, amounts and shop sections.
 */
import type { Chip } from '../chips/chips'
import { chipAmount } from '../../pages/List/chipText'
import { displayName } from './shoppingList'
import { SHOP_SECTIONS } from './sections'

type ExportChip = Pick<Chip, 'name' | 'section' | 'total' | 'item' | 'greyed'>

/** Items still on the list: not removed from every recipe, grouped in shop order. */
const groups = (
  chips: readonly ExportChip[]
): { section: string; rows: { item: string; amount: string }[] }[] =>
  SHOP_SECTIONS.map((section) => ({
    section,
    rows: chips
      .filter((chip) => chip.section === section && !chip.greyed)
      .map((chip) => ({ item: displayName(chip), amount: chipAmount(chip) }))
  })).filter((group) => group.rows.length > 0)

/** The list as text, one section heading and one "- item: amount" line per item. */
export const listText = (chips: readonly ExportChip[]): string =>
  groups(chips)
    .map((group) =>
      [
        group.section,
        ...group.rows.map((row) => '- ' + row.item + ': ' + row.amount)
      ].join('\n')
    )
    .join('\n\n')

/** A CSV cell, quoted when it holds a comma, quote or line break. */
export const csvCell = (value: string): string =>
  /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value

/** The list as CSV: section, item, amount. */
export const listCsv = (chips: readonly ExportChip[]): string =>
  [
    'section,item,amount',
    ...groups(chips).flatMap((group) =>
      group.rows.map((row) =>
        [group.section, row.item, row.amount].map(csvCell).join(',')
      )
    )
  ].join('\r\n')
