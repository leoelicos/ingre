/*
 * Voice commands (A.15), behind the `voicecommands` flag: a minimal microphone button in
 * the top header opens a draggable bottom sheet. The microphone is only used after the
 * person presses "Allow microphone", and it reuses the War room's recognisers (#207):
 * the browser's Web Speech, or the free on-device model. Typing a command is always the
 * fallback. Dismissal state is persisted in localStorage.
 */
import type { FC, FormEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay
} from 'react-aria-components'
import { useNavigate } from 'react-router-dom'
import { translate, useT } from '../i18n'
import { MicDeniedNote } from './MicDeniedNote'
import { useExplore } from '../utils/explore/ExploreContext'
import { useFlag } from '../utils/flags/useFlag'
import { SHEET_SWIPE, useSwipe } from '../utils/gestures/swipe'
import {
  denyMic,
  useMicPermission,
  useMicPermissionChange
} from '../utils/voice/micPermission'
import { addExtraToStorage } from '../utils/voice/addExtra'
import type { CommandResult } from '../utils/voice/commands'
import { commandFor } from '../utils/voice/commands'
import type { VoiceSetup } from '../utils/voice/useVoiceCapture'
import { browserSetup, useVoiceCapture } from '../utils/voice/useVoiceCapture'

/** Dialog id wired to the header trigger via aria-controls. */
export const VOICE_SHEET_ID = 'voice-commands-sheet'

/** Persisted dismissal flag set when the sheet is dismissed (Not now, backdrop, Escape, swipe). */
export const VOICE_DISMISSED_KEY = 'ingre.voiceCommands.dismissed'

const MIC_TRIGGER =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-hairline bg-surface text-text hover:text-primary data-[focus-visible]:focus-ring'

const PRIMARY_BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-5 text-sm font-semibold text-on-primary shadow-raised data-[focus-visible]:focus-ring'

const SECONDARY_BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-pill border border-[color-mix(in_srgb,var(--color-primary)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)] px-4 text-sm font-semibold text-primary data-[focus-visible]:focus-ring'

const TERTIARY_BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-pill border-0 bg-transparent px-4 text-sm font-medium text-text-secondary hover:text-text data-[focus-visible]:focus-ring'

const CLOSE_BUTTON =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-hairline bg-bg text-lg font-medium text-text data-[focus-visible]:focus-ring'

const OVERLAY =
  'fixed inset-0 z-scrim flex items-end justify-center bg-black/60 backdrop-blur-sm desk:items-center desk:p-6 motion-safe:data-[entering]:animate-fade-in motion-safe:data-[exiting]:animate-fade-out'

const SHEET_PANEL =
  'relative z-sheet flex max-h-[90dvh] w-full flex-col rounded-t-2xl border-t border-hairline bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))] text-text shadow-raised motion-safe:data-[entering]:animate-sheet-in motion-safe:data-[exiting]:animate-sheet-out desk:max-h-[85dvh] desk:max-w-lg desk:rounded-2xl desk:border desk:pb-4 desk:motion-safe:data-[entering]:animate-fade-in desk:motion-safe:data-[exiting]:animate-fade-out'

/** What happened, for the status line. */
export const resultText = (result: CommandResult): string => {
  switch (result.kind) {
    case 'add':
      return translate('voiceCommands.added', { name: result.name })
    case 'search':
      return translate('voiceCommands.searched', { term: result.term })
    case 'navigate':
      return translate('voiceCommands.went')
    case 'notFound':
      return translate('voiceCommands.notFound', { term: result.term })
    case 'unknown':
      return translate('voiceCommands.unknown', { text: result.text })
  }
}

const MicIcon: FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5"
  >
    <rect
      x="9"
      y="3"
      width="6"
      height="11"
      rx="3"
    />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
    <path d="M9 21h6" />
  </svg>
)

const SheetBody: FC<{
  setup: () => VoiceSetup
  postponed: boolean
  onNotNow: () => void
}> = ({ setup, postponed, onNotNow }) => {
  const t = useT()
  const navigate = useNavigate()
  const explore = useExplore()
  const [allowed, setAllowed] = useState(false)
  const [typed, setTyped] = useState('')
  const [status, setStatus] = useState('')
  // While the modal sheet is open, keep focus inside it without opening the mobile keyboard;
  // closing returns it to the header mic.
  const focusSheet = useCallback((): void => {
    document.getElementById(VOICE_SHEET_ID)?.focus({ preventScroll: true })
  }, [])
  const mic = useMicPermission()
  useEffect(() => {
    if (mic.denied && !mic.dismissed) denyMic()
    // Only when the sheet opens: a dismissed note stays dismissed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mic.denied])
  useMicPermissionChange(() => {
    setAllowed(false)
  })
  const run = (text: string): void =>
    setStatus(
      resultText(
        commandFor(text, {
          add: (item) => addExtraToStorage(item),
          search: (term) => explore.setQuery(term),
          navigate: (to) => navigate(to)
        })
      )
    )
  const voice = useVoiceCapture(run, setup)
  const previousDenied = useRef(mic.denied)
  useEffect(() => {
    if (previousDenied.current !== mic.denied) {
      previousDenied.current = mic.denied
      const active = document.activeElement
      // Touch does not always focus a button, and the dialog may take back lost focus.
      if (active === document.body || active?.id === VOICE_SHEET_ID)
        focusSheet()
    }
  }, [mic.denied, focusSheet])
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (typed.trim() !== '') run(typed)
    setTyped('')
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2 pt-1 text-text">
      <p className="m-0 text-sm text-text-secondary">
        {t('voiceCommands.help')}
      </p>
      {voice.state.engine !== null &&
        !mic.denied &&
        !postponed &&
        (allowed ? (
          <div className="flex flex-wrap gap-2">
            <Button
              aria-pressed={voice.active}
              onPress={voice.toggle}
              className={PRIMARY_BUTTON}
            >
              {t(voice.active ? 'voiceCommands.stop' : 'voiceCommands.listen')}
            </Button>
          </div>
        ) : (
          <div
            data-mic-prompt=""
            className="flex flex-col gap-3"
          >
            <p className="m-0 text-sm text-text">
              {t('voiceCommands.permission')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onPress={() => {
                  setAllowed(true)
                  voice.start()
                }}
                className={PRIMARY_BUTTON}
              >
                {t('voiceCommands.allow')}
              </Button>
              <Button
                onPress={onNotNow}
                className={TERTIARY_BUTTON}
              >
                {t('voiceCommands.notNow')}
              </Button>
            </div>
          </div>
        ))}
      {voice.state.engine !== null && (
        <MicDeniedNote restoreFocus={focusSheet} />
      )}
      <form
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2 pt-1"
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-text-secondary">
          {t('voiceCommands.type')}
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-11 w-full min-w-0 max-w-full rounded-control border border-hairline bg-bg px-3 text-text focus-visible:focus-ring"
          />
        </label>
        <Button
          type="submit"
          className={SECONDARY_BUTTON}
        >
          {t('voiceCommands.run')}
        </Button>
      </form>
      <p
        role="status"
        className="m-0 min-h-[1.25rem] text-sm text-text-secondary"
      >
        {status}
      </p>
    </div>
  )
}

/** Header microphone trigger and its draggable bottom sheet; nothing while the flag is off. */
export const VoiceCommands: FC<{ setup?: () => VoiceSetup }> = ({
  setup = browserSetup
}) => {
  const t = useT()
  const on = useFlag('voicecommands')
  const [open, setOpen] = useState(false)
  const [postponed, setPostponed] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const restoreFocus = useCallback(
    (): void => trigger.current?.focus({ preventScroll: true }),
    []
  )
  useEffect(() => {
    if (wasOpen.current && !open) restoreFocus()
    wasOpen.current = open
  }, [open, restoreFocus])
  const dismiss = useCallback((): void => {
    localStorage.setItem(VOICE_DISMISSED_KEY, '1')
    setOpen(false)
  }, [])
  const handleNotNow = useCallback((): void => {
    setPostponed(true)
    dismiss()
  }, [dismiss])
  const swipe = useSwipe(SHEET_SWIPE, open, dismiss)
  useMicPermissionChange((denied) => {
    if (!denied) setPostponed(false)
  })
  if (!on) return null
  return (
    <>
      <Button
        ref={trigger}
        data-voice-commands=""
        aria-label={t('voiceCommands.title')}
        aria-expanded={open}
        aria-controls={VOICE_SHEET_ID}
        onPress={() => setOpen(true)}
        className={MIC_TRIGGER}
      >
        <MicIcon />
      </Button>
      <ModalOverlay
        isOpen={open}
        isDismissable
        onOpenChange={dismiss}
        className={OVERLAY}
      >
        <Modal
          className={SHEET_PANEL}
          style={{ transform: swipe.transform }}
        >
          <Dialog
            id={VOICE_SHEET_ID}
            className="flex min-h-0 flex-1 flex-col outline-none"
          >
            <div
              {...swipe.handlers}
              data-sheet-grip=""
              className="flex shrink-0 touch-none select-none flex-col gap-1 px-4 pb-2 pt-2.5 desk:touch-auto desk:pt-4"
            >
              <span
                aria-hidden="true"
                className="mx-auto block h-1.5 w-12 rounded-pill bg-border desk:hidden"
              />
              <div className="flex items-center gap-2">
                <Heading
                  slot="title"
                  className="m-0 flex-1 font-serif text-2xl font-medium tracking-[-0.01em] text-text"
                >
                  {t('voiceCommands.title')}
                </Heading>
                <Button
                  aria-label={t('sheet.close', {
                    title: t('voiceCommands.title')
                  })}
                  onPress={dismiss}
                  className={CLOSE_BUTTON}
                >
                  <span aria-hidden="true">✕</span>
                </Button>
              </div>
            </div>
            <SheetBody
              setup={setup}
              postponed={postponed}
              onNotNow={handleNotNow}
            />
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  )
}
