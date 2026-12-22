import type { FC } from 'react'
import { useState } from 'react'
import { Button, Input, TextField } from 'react-aria-components'
import { useT } from '../../i18n'
import type { Suggestion } from '../../utils/photoscan/suggest'

/*
 * The confirmation list (A.1): what the scan suggested, or what the person typed, each editable
 * and removable. Nothing is added until "Add … to Extra" is pressed, and the person can always
 * type items themselves, with or without a photo.
 */

interface Row {
  readonly key: number
  readonly name: string
  readonly confidence: number | null
}

const FIELD =
  'min-h-[44px] w-full rounded-control border border-text-secondary bg-bg px-3 text-text data-[focus-visible]:focus-ring'
const BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-control border border-text-secondary px-3 font-semibold text-text data-[disabled]:opacity-50 data-[focus-visible]:focus-ring'

export const ConfirmList: FC<{
  initial: readonly Suggestion[]
  /** the names as they stand when the person confirms; blank ones are left out */
  onConfirm: (names: string[]) => void
}> = ({ initial, onConfirm }) => {
  const t = useT()
  const [rows, setRows] = useState<readonly Row[]>(
    initial.map((one, key) => ({ key, ...one }))
  )
  const [next, setNext] = useState(initial.length)
  const [typed, setTyped] = useState('')
  const names = rows.map((row) => row.name.trim()).filter((name) => name !== '')

  const add = (): void => {
    const name = typed.trim()
    if (name === '') return
    setRows([...rows, { key: next, name, confidence: null }])
    setNext(next + 1)
    setTyped('')
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 ? (
        <p className="m-0 text-text-secondary">{t('photoscan.empty')}</p>
      ) : (
        <ul
          aria-label={t('photoscan.list')}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {rows.map((row, index) => (
            <li
              key={row.key}
              className="flex flex-col gap-1 rounded-card bg-surface p-2"
            >
              <div className="flex items-center gap-2">
                <TextField
                  aria-label={t('photoscan.itemName', { n: index + 1 })}
                  value={row.name}
                  onChange={(name) =>
                    setRows(
                      rows.map((one) =>
                        one.key === row.key ? { ...one, name } : one
                      )
                    )
                  }
                  className="flex-1"
                >
                  <Input className={FIELD} />
                </TextField>
                <Button
                  aria-label={t('photoscan.remove', { name: row.name })}
                  onPress={() =>
                    setRows(rows.filter((one) => one.key !== row.key))
                  }
                  className={BUTTON}
                >
                  <span aria-hidden="true">✕</span>
                </Button>
              </div>
              <span className="text-xs text-text-secondary">
                {row.confidence === null
                  ? t('photoscan.manual')
                  : t('photoscan.confidence', {
                      percent: Math.round(row.confidence * 100)
                    })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          add()
        }}
      >
        <TextField
          aria-label={t('photoscan.typeLabel')}
          value={typed}
          onChange={setTyped}
          className="flex-1"
        >
          <Input className={FIELD} />
        </TextField>
        <Button
          type="submit"
          className={BUTTON}
        >
          {t('photoscan.addItem')}
        </Button>
      </form>
      <Button
        isDisabled={names.length === 0}
        onPress={() => onConfirm(names)}
        className={`${BUTTON} bg-chip-active`}
      >
        {t('photoscan.confirm', { count: names.length })}
      </Button>
    </div>
  )
}
