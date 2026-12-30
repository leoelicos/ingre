import type { FC } from 'react'
import { useState } from 'react'
import { Button, Group, Input, Label, NumberField } from 'react-aria-components'
import { translate } from '../../i18n'
import type { CopyLine } from '../../utils/balance/copies'
import { MAX_PORTIONS, MIN_PORTIONS } from '../../utils/balance/copies'
import { capitaliseFirst } from '../../utils/capitaliseFirst'
import { scaledAmountText, scaledLines } from '../../utils/servings/scale'
import { ROW_HEADING } from './RecipeRows'

/**
 * The serving scaler (A.8), behind the `scaler` flag: servings from 1 to 12 and the recipe's
 * amounts scaled to them, updated as the number changes. It starts at the copy's portions and
 * only previews: the list and the copy are not changed.
 */
export const ServingScaler: FC<{
  lines: readonly CopyLine[]
  portions: number
}> = ({ lines, portions }) => {
  const [servings, setServings] = useState(portions)
  const shown = servings
  return (
    <section
      aria-label={translate('scaler.title')}
      className="flex flex-col gap-2"
    >
      <h3 className={ROW_HEADING}>{translate('scaler.title')}</h3>
      <NumberField
        value={servings}
        minValue={MIN_PORTIONS}
        maxValue={MAX_PORTIONS}
        step={1}
        formatOptions={{ maximumFractionDigits: 0 }}
        onChange={setServings}
        className="flex items-center gap-2"
      >
        <Label className="text-sm font-semibold">
          {translate('scaler.servings')}
        </Label>
        <Group className="flex items-center gap-1">
          <Button
            slot="decrement"
            className="h-11 w-11 rounded-control border border-border bg-surface text-text focus-visible:focus-ring"
          >
            −
          </Button>
          <Input className="h-11 w-16 rounded-control border border-border bg-surface px-2 text-center font-sans tabular-nums text-text focus-visible:focus-ring" />
          <Button
            slot="increment"
            className="h-11 w-11 rounded-control border border-border bg-surface text-text focus-visible:focus-ring"
          >
            +
          </Button>
        </Group>
      </NumberField>
      <ul className="m-0 flex list-none flex-col p-0 font-sans text-sm tabular-nums">
        {scaledLines(lines, portions, shown).map((line) => (
          <li
            key={line.ingredientId}
            className="border-b border-hairline py-1.5"
          >
            {translate('scaler.line', {
              name: capitaliseFirst(line.name),
              amount: scaledAmountText(line)
            })}
          </li>
        ))}
      </ul>
    </section>
  )
}
