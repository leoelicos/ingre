/*
 * Copy as text and Download CSV for the Ingredients list (A.18), behind the `export` flag.
 * Plain text and a file the browser saves: no retailer API and no affiliate links.
 */
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import { translate, useT } from '../../i18n'
import type { Chip } from '../../utils/chips/chips'
import { listCsv, listText } from '../../utils/shopping/cartExport'
import { ACTION_BUTTON } from './Filters'

/** Saves text as a file the browser downloads. */
export const downloadFile = (
  text: string,
  name: string,
  type = 'text/csv;charset=utf-8'
): void => {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const CartExport: FC<{ chips: readonly Chip[] }> = ({ chips }) => {
  const t = useT()
  const [message, setMessage] = useState('')
  const copy = (): void => {
    navigator.clipboard.writeText(listText(chips)).then(
      () => setMessage(translate('cartExport.copied')),
      () => setMessage(translate('cartExport.copyFailed'))
    )
  }
  return (
    <>
      <Button
        onPress={copy}
        className={ACTION_BUTTON}
      >
        {t('cartExport.copy')}
      </Button>
      <Button
        onPress={() => downloadFile(listCsv(chips), 'ingre-list.csv')}
        className={ACTION_BUTTON}
      >
        {t('cartExport.csv')}
      </Button>
      <p
        role="status"
        className="sr-only"
      >
        {message}
      </p>
    </>
  )
}
