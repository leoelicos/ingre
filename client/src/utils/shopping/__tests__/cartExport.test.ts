import type { Chip } from '../../chips/chips'
import { csvCell, listCsv, listText } from '../cartExport'

const chip = (
  name: string,
  section: Chip['section'],
  extra: Partial<Chip> = {}
): Chip =>
  ({
    id: name,
    name,
    item: null,
    unit: 'count',
    sources: [],
    total: { amount: 2, unit: 'count' },
    extra: null,
    section,
    group: section,
    crossed: false,
    greyed: false,
    customised: false,
    ...extra
  } as Chip)

const chips = [
  chip('brown onion', 'Fruit & Veg'),
  chip('milk, full cream', 'Dairy, Eggs & Fridge'),
  chip('old bread', 'Bakery', { greyed: true }),
  chip('carrot', 'Fruit & Veg', { crossed: true })
]

describe('Feature: Retailer cart export (A.18)', () => {
  it('Scenario: text lists items under their shop section, in shop order', () => {
    expect(listText(chips)).toBe(
      [
        'Fruit & Veg',
        '- Brown onion: 2 items',
        '- Carrot: 2 items',
        '',
        'Dairy, Eggs & Fridge',
        '- Milk, full cream: 2 items'
      ].join('\n')
    )
  })

  it('Scenario: items removed from every recipe are left out, and an empty list gives empty text', () => {
    expect(listText([chip('old bread', 'Bakery', { greyed: true })])).toBe('')
    expect(listCsv([])).toBe('section,item,amount')
  })

  it('Scenario: CSV has a header and quotes cells with commas or quotes', () => {
    expect(listCsv(chips)).toBe(
      [
        'section,item,amount',
        'Fruit & Veg,Brown onion,2 items',
        'Fruit & Veg,Carrot,2 items',
        '"Dairy, Eggs & Fridge","Milk, full cream",2 items'
      ].join('\r\n')
    )
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('plain')).toBe('plain')
  })
})
