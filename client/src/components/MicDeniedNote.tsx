/* A calm, dismissible note in the page flow, shown after microphone access is refused. */
import type { FC, KeyboardEvent, ReactNode } from 'react'
import { Button } from 'react-aria-components'
import { useT } from '../i18n'
import { dismissMicNote, useMicPermission } from '../utils/voice/micPermission'

export const MicNoteBox: FC<{
  denied: boolean
  restoreFocus: () => void
  empty: boolean
  children: ReactNode
}> = ({ denied, restoreFocus, empty, children }) => {
  const t = useT()
  const dismiss = (): void => {
    dismissMicNote()
    restoreFocus()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (denied && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }
  }
  return (
    <div
      onKeyDown={onKeyDown}
      data-mic-denied={denied ? '' : undefined}
      className={
        denied
          ? 'flex w-full min-w-0 items-center gap-2 rounded-control border border-hairline bg-surface py-1 pl-3 pr-1 text-text'
          : empty
          ? 'sr-only'
          : 'flex w-full min-w-0'
      }
    >
      {children}
      {denied && (
        <Button
          aria-label={t('micPermission.dismiss')}
          onPress={dismiss}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-pill px-3 text-sm font-semibold text-primary data-[focus-visible]:focus-ring"
        >
          {t('micPermission.dismissShort')}
        </Button>
      )}
    </div>
  )
}

export const MicDeniedNote: FC<{ restoreFocus: () => void }> = ({
  restoreFocus
}) => {
  const t = useT()
  const { note } = useMicPermission()
  return (
    <MicNoteBox
      denied={note}
      empty={!note}
      restoreFocus={restoreFocus}
    >
      <p
        aria-live="polite"
        className={
          note ? 'm-0 min-w-0 flex-1 break-words text-sm text-text' : 'sr-only'
        }
      >
        {note ? t('warRoom.voice.denied') : ''}
      </p>
    </MicNoteBox>
  )
}
