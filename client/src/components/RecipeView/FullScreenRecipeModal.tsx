import type { FC, ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay
} from 'react-aria-components'
import { useT } from '../../i18n'

const CLOSE_BUTTON =
  'inline-flex min-h-12 shrink-0 items-center gap-2 rounded-pill border-2 border-primary bg-primary px-4 font-semibold text-on-primary data-[focus-visible]:focus-ring'

/**
 * A whole-screen view of one recipe. React Aria's modal gives it role="dialog" and
 * aria-modal, traps focus, closes it on Escape, locks page scroll while it is open, and
 * puts focus back on the button that opened it. The header (title and Close) stays at the
 * top while the recipe scrolls.
 */
export const FullScreenRecipeModal: FC<{
  title: string
  isOpen: boolean
  onClose: () => void
  children: ReactNode
}> = ({ title, isOpen, onClose, children }) => {
  const t = useT()
  const dialog = useRef<HTMLElement>(null)
  /*
   * React Aria leaves aria-modal off its dialogs (a Safari iframe focus bug), and relies on
   * hiding the rest of the page instead. Set it here so the dialog says it is modal.
   */
  useEffect(() => {
    if (isOpen) dialog.current?.setAttribute('aria-modal', 'true')
  }, [isOpen])
  /*
   * Escape closes the full-screen view, unless the recipe's "add an ingredient" area is
   * open: then Escape closes that area first (and returns focus to its plus button).
   * Listened for on the document, because focus may sit on the dialog itself.
   */
  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (
        dialog.current?.querySelector('[data-plus-zone] [aria-expanded="true"]')
      ) {
        return
      }
      onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])
  return (
    <ModalOverlay
      isOpen={isOpen}
      /* a controlled modal only ever asks to close: Escape */
      onOpenChange={onClose}
      /* Escape is handled above, so an open inner area can take it first */
      isKeyboardDismissDisabled
      className="fixed inset-0 z-50 flex bg-bg"
    >
      <Modal className="flex h-[100dvh] w-full flex-col bg-bg text-text">
        <Dialog
          ref={dialog}
          className="flex min-h-0 flex-1 flex-col outline-none"
        >
          <header className="sticky top-0 z-10 flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <Heading
              slot="title"
              className="m-0 min-w-0 flex-1 break-words text-xl font-bold text-text"
            >
              {title}
            </Heading>
            <Button
              onPress={onClose}
              aria-label={t('recipeView.closeLabel', { title })}
              className={CLOSE_BUTTON}
            >
              <span aria-hidden="true">✕</span>
              <span>{t('recipeView.close')}</span>
            </Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
            <div className="mx-auto flex w-full max-w-layout flex-col gap-4">
              {children}
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
