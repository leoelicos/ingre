import type { FC } from 'react'
import { useReducer, useRef } from 'react'
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay
} from 'react-aria-components'
import { MicDeniedNote } from '../../components/MicDeniedNote'
import { useT } from '../../i18n'
import type { LibraryRecipe } from '../../types/library'
import { cookReducer, initialCook } from '../../utils/cook/steps'
import { useCookVoice } from '../../utils/cook/useCookVoice'
import { browserWakeLock, useWakeLock } from '../../utils/cook/useWakeLock'
import type { WakeLockHost } from '../../utils/cook/useWakeLock'
import type { RecogniserConstructor } from '../../utils/voice/speech'
import { recogniserConstructor } from '../../utils/voice/speech'
import type { VoiceError } from '../../utils/voice/types'

/*
 * Hands-free cooking mode (A.2): one step at a time in large type, the screen kept on, and
 * "next", "previous" and "repeat" by voice where the browser can listen. The big buttons do
 * the same and always work. The recipe is already in the app, so nothing is fetched.
 */

const BIG_BUTTON =
  'inline-flex min-h-[64px] flex-1 items-center justify-center rounded-card border-2 border-text-secondary bg-surface px-4 text-xl font-bold text-text data-[disabled]:opacity-40 data-[focus-visible]:focus-ring'
const SMALL_BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-control border border-text-secondary px-3 font-semibold text-text data-[focus-visible]:focus-ring'

const voiceProblem = (t: ReturnType<typeof useT>, error: VoiceError): string =>
  error === 'noSpeech' ? t('cook.voiceNoSpeech') : t('cook.voiceFailed')

export const CookMode: FC<{
  recipe: LibraryRecipe
  onExit: () => void
  /** the browser's wake lock, or null for none; the app passes its own */
  wakeLock?: WakeLockHost | null
  /** the browser's speech recogniser, or null for none; the app passes its own */
  speech?: RecogniserConstructor | null
}> = ({
  recipe,
  onExit,
  wakeLock = browserWakeLock(),
  speech = recogniserConstructor()
}) => {
  const t = useT()
  const [state, move] = useReducer(cookReducer, initialCook)
  const steps = recipe.method.length
  const screen = useWakeLock(wakeLock)
  const voice = useCookVoice(speech, (type) => move({ type, steps }))
  const text = recipe.method[state.index]
  const micButton = useRef<HTMLButtonElement>(null)

  return (
    <ModalOverlay
      isOpen
      /* a controlled modal only ever asks to close: Escape */
      onOpenChange={onExit}
      className="fixed inset-0 z-50 bg-bg"
    >
      <Modal className="flex h-full w-full flex-col bg-bg text-text">
        <Dialog
          aria-label={recipe.name}
          className="flex min-h-0 flex-1 flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none"
        >
          <div className="flex items-center gap-3">
            <Heading
              slot="title"
              className="m-0 flex-1 text-lg font-bold"
            >
              {recipe.name}
            </Heading>
            <Button
              onPress={onExit}
              className={SMALL_BUTTON}
            >
              {t('cook.close')}
            </Button>
          </div>
          {text === undefined ? (
            <p className="m-0 flex-1 text-2xl">{t('cook.noSteps')}</p>
          ) : (
            <>
              <p className="m-0 text-base font-semibold text-text-secondary">
                {t('cook.step', { n: state.index + 1, total: steps })}
              </p>
              <p
                key={`${state.index}-${state.repeats}`}
                data-testid="cook-step"
                aria-live="polite"
                className="m-0 flex-1 overflow-y-auto text-3xl font-bold leading-snug desk:text-5xl"
              >
                {text}
              </p>
              <div className="flex gap-3">
                <Button
                  isDisabled={state.index === 0}
                  onPress={() => move({ type: 'previous', steps })}
                  className={BIG_BUTTON}
                >
                  {t('cook.previous')}
                </Button>
                <Button
                  onPress={() => move({ type: 'repeat', steps })}
                  className={BIG_BUTTON}
                >
                  {t('cook.repeat')}
                </Button>
                <Button
                  isDisabled={state.index === steps - 1}
                  onPress={() => move({ type: 'next', steps })}
                  className={BIG_BUTTON}
                >
                  {t('cook.next')}
                </Button>
              </div>
            </>
          )}
          <div className="flex flex-col gap-2 text-sm text-text-secondary">
            {voice.supported ? (
              <Button
                ref={micButton}
                aria-pressed={voice.listening}
                onPress={voice.toggle}
                className={SMALL_BUTTON}
              >
                {voice.listening ? t('cook.voiceStop') : t('cook.voiceStart')}
              </Button>
            ) : (
              <p className="m-0">{t('cook.voiceUnsupported')}</p>
            )}
            {voice.listening && (
              <p
                role="status"
                className="m-0"
              >
                {t('cook.voiceHint')}
              </p>
            )}
            {voice.supported && (
              <MicDeniedNote restoreFocus={() => micButton.current?.focus()} />
            )}
            {voice.error !== null && voice.error !== 'denied' && (
              <p
                role="alert"
                className="m-0"
              >
                {voiceProblem(t, voice.error)}
              </p>
            )}
            {screen === 'unsupported' || screen === 'denied' ? (
              <p
                role="status"
                className="m-0"
              >
                {t('cook.screenMayTurnOff')}
              </p>
            ) : null}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
