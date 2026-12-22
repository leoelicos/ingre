/*
 * Voice commands (A.15), behind the `voicecommands` flag: a button opens a small panel.
 * The microphone is only used after the person presses "Allow microphone", and it reuses the
 * War room's recognisers (#207): the browser's Web Speech, or the free on-device model.
 * Typing a command is always there as the fallback.
 */
import type { FC, FormEvent } from 'react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import { useNavigate } from 'react-router-dom'
import { translate, useT } from '../i18n'
import { useExplore } from '../utils/explore/ExploreContext'
import { useFlag } from '../utils/flags/useFlag'
import { addExtraToStorage } from '../utils/voice/addExtra'
import type { CommandResult } from '../utils/voice/commands'
import { commandFor } from '../utils/voice/commands'
import type { VoiceSetup } from '../utils/voice/useVoiceCapture'
import { browserSetup, useVoiceCapture } from '../utils/voice/useVoiceCapture'

const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border-2 border-primary px-4 text-sm font-semibold text-primary data-[focus-visible]:focus-ring'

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

const Panel: FC<{ setup: () => VoiceSetup }> = ({ setup }) => {
  const t = useT()
  const navigate = useNavigate()
  const explore = useExplore()
  const [allowed, setAllowed] = useState(false)
  const [typed, setTyped] = useState('')
  const [status, setStatus] = useState('')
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
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (typed.trim() !== '') run(typed)
    setTyped('')
  }
  return (
    <div
      role="group"
      aria-label={t('voiceCommands.title')}
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-surface p-3 text-text"
    >
      <p className="m-0 text-sm">{t('voiceCommands.help')}</p>
      {voice.state.engine !== null &&
        (allowed ? (
          <Button
            aria-pressed={voice.active}
            onPress={voice.toggle}
            className={BUTTON}
          >
            {t(voice.active ? 'voiceCommands.stop' : 'voiceCommands.listen')}
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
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
                onPress={() => setAllowed(false)}
                className={BUTTON}
              >
                {t('voiceCommands.notNow')}
              </Button>
            </div>
          </div>
        ))}
      <form
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('voiceCommands.type')}
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-11 rounded-control border border-border bg-surface px-3 text-text focus-visible:focus-ring"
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
  if (!on) return null
  return (
    <div className="mx-auto flex w-full max-w-layout flex-col gap-2 px-gutter">
      <Button
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        className={BUTTON + ' self-end'}
      >
        {t('voiceCommands.title')}
      </Button>
      {open && <Panel setup={setup} />}
    </div>
  )
}
