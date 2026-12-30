/*
 * Copy as text, Download CSV, and Refresh consolidated into an accessible Export ▾ overflow menu
 * for the Ingredients list (A.18), without altering underlying handler functions.
 */
import type { FC, KeyboardEvent } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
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

const MENU_ITEM =
  'flex min-h-[44px] w-full items-center rounded-control px-3 text-left font-sans text-sm font-normal text-text hover:bg-highlight focus-visible:focus-ring'

export const ExportMenu: FC<{
  chips: readonly Chip[]
  exportOn: boolean
  triggerId: string
  onRefresh: () => void
}> = ({ chips, exportOn, triggerId, onRefresh }) => {
  const t = useT()
  const menuId = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = (restoreFocus: boolean): void => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return undefined
    const items =
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
    items?.[0]?.focus()
    const onPointerDown = (event: MouseEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close(true)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]'
      ) ?? []
    )
    const idx = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(idx + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(idx - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  const copy = (): void => {
    navigator.clipboard.writeText(listText(chips)).then(
      () => setMessage(translate('cartExport.copied')),
      () => setMessage(translate('cartExport.copyFailed'))
    )
    close(true)
  }

  const download = (): void => {
    downloadFile(listCsv(chips), 'ingre-list.csv')
    close(true)
  }

  const refresh = (): void => {
    setOpen(false)
    onRefresh()
  }

  return (
    <div
      ref={rootRef}
      className="relative inline-block"
    >
      <Button
        ref={triggerRef}
        id={triggerId}
        aria-haspopup="menu"
        aria-expanded={open}
        {...(open ? { 'aria-controls': menuId } : {})}
        onPress={() => setOpen((prev) => !prev)}
        className={ACTION_BUTTON}
      >
        <span>{t('cartExport.menu')}</span>
        <span aria-hidden="true">▾</span>
      </Button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={t('cartExport.menu')}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 z-20 mt-1 min-w-[11rem] rounded-card border border-hairline bg-surface p-1 shadow-card"
        >
          {exportOn && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={copy}
                className={MENU_ITEM}
              >
                {t('cartExport.copy')}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={download}
                className={MENU_ITEM}
              >
                {t('cartExport.csv')}
              </button>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={refresh}
            className={MENU_ITEM}
          >
            {t('ingredients.refresh')}
          </button>
        </div>
      )}
      <p
        role="status"
        className="sr-only"
      >
        {message}
      </p>
    </div>
  )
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
