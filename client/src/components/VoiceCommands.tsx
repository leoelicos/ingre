/*
 * Voice commands (A.15), behind the `voicecommands` flag: a button opens a small panel.
 * The microphone is only used after the person presses "Allow microphone", and it reuses the
 * War room's recognisers (#207): the browser's Web Speech, or the free on-device model.
 * Typing a command is always there as the fallback.
 */
import type { FC, FormEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from 'react-aria-components'
import { useNavigate } from 'react-router-dom'
import { translate, useT } from '../i18n'
import { MicDeniedNote } from './MicDeniedNote'
import { useExplore } from '../utils/explore/ExploreContext'
import { useFlag } from '../utils/flags/useFlag'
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

const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border-2 border-primary px-4 text-sm font-semibold text-primary data-[focus-visible]:focus-ring'

const PANEL_ID = 'voice-commands-panel'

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

const Panel: FC<{
  setup: () => VoiceSetup
  postponed: boolean
  postpone: (value: boolean) => void
  restoreFocus: () => void
}> = ({ setup, postponed, postpone, restoreFocus }) => {
  const t = useT()
  const navigate = useNavigate()
  const explore = useExplore()
  const [allowed, setAllowed] = useState(false)
  const [typed, setTyped] = useState('')
  const [status, setStatus] = useState('')
  const mic = useMicPermission()
  useEffect(() => {
    if (mic.denied && !mic.dismissed) denyMic()
    // Only when the panel opens: a dismissed note stays dismissed.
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
  const hadFocus = useRef(false)
  const previousDenied = useRef(mic.denied)
  useEffect(() => {
    if (previousDenied.current !== mic.denied) {
      previousDenied.current = mic.denied
      if (hadFocus.current && document.activeElement === document.body)
        restoreFocus()
    }
  }, [mic.denied, restoreFocus])
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (typed.trim() !== '') run(typed)
    setTyped('')
  }
  return (
    <div
      id={PANEL_ID}
      onFocus={() => {
        hadFocus.current = true
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget !== null &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          hadFocus.current = false
      }}
      role="group"
      aria-label={t('voiceCommands.title')}
      className="flex w-full min-w-0 flex-col gap-2 rounded-card border-2 border-border bg-surface p-3 text-text"
    >
      <p className="m-0 text-sm">{t('voiceCommands.help')}</p>
      {voice.state.engine !== null &&
        !mic.denied &&
        !postponed &&
        (allowed ? (
          <Button
            aria-pressed={voice.active}
            onPress={voice.toggle}
            className={BUTTON}
          >
            {t(voice.active ? 'voiceCommands.stop' : 'voiceCommands.listen')}
          </Button>
        ) : (
          <div
            data-mic-prompt=""
            className="flex flex-col gap-2"
          >
            <p className="m-0 text-sm">{t('voiceCommands.permission')}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                onPress={() => {
                  setAllowed(true)
                  voice.start()
                }}
                className={BUTTON}
              >
                {t('voiceCommands.allow')}
              </Button>
              <Button
                onPress={() => {
                  postpone(true)
                  restoreFocus()
                }}
                className={BUTTON}
              >
                {t('voiceCommands.notNow')}
              </Button>
            </div>
          </div>
        ))}
      {voice.state.engine !== null && (
        <MicDeniedNote restoreFocus={restoreFocus} />
      )}
      <form
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          {t('voiceCommands.type')}
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-11 w-full min-w-0 max-w-full rounded-control border border-border bg-surface px-3 text-text focus-visible:focus-ring"
          />
        </label>
        <Button
          type="submit"
          className={BUTTON}
        >
          {t('voiceCommands.run')}
        </Button>
      </form>
      <p
        role="status"
        className="m-0 text-sm"
      >
        {status}
      </p>
    </div>
  )
}

/** The voice commands button and its panel; nothing while the flag is off. */
export const VoiceCommands: FC<{ setup?: () => VoiceSetup }> = ({
  setup = browserSetup
}) => {
  const t = useT()
  const on = useFlag('voicecommands')
  const [open, setOpen] = useState(false)
  const [postponed, setPostponed] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const dock = useRef<HTMLDivElement>(null)
  const mic = useMicPermission()
  useEffect(() => {
    if (open) (dock.current as HTMLDivElement).scrollIntoView({ block: 'end' })
  }, [open, mic.denied, mic.note])
  const restoreFocus = useCallback(
    (): void => trigger.current?.focus({ preventScroll: true }),
    []
  )
  useMicPermissionChange((denied) => {
    if (!denied) setPostponed(false)
  })
  if (!on) return null
  return (
    /* In the page flow, before the bottom navigation, so the panel never covers content. */
    <div
      ref={dock}
      data-voice-commands=""
      className={
        'mx-auto flex w-full max-w-layout flex-col items-start gap-2 px-gutter ' +
        (open ? 'pb-52' : 'pb-4')
      }
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <Button
        ref={trigger}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        className={BUTTON + ' bg-surface'}
      >
        {t('voiceCommands.title')}
      </Button>
      {open && (
        <Panel
          setup={setup}
          postponed={postponed}
          postpone={setPostponed}
          restoreFocus={restoreFocus}
        />
      )}
    </div>
  )
}
