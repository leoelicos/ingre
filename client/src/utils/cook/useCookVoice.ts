/*
 * Cook mode (A.2): voice commands with the browser's own speech recognition (Web Speech API).
 * Nothing starts until the person presses the button, which is when the browser asks for the
 * microphone. No model is downloaded and nothing goes to a server of ours. Without speech
 * recognition the buttons still do everything.
 */
import { useEffect, useRef, useState } from 'react'
import {
  denyMic,
  micDenied,
  useMicPermission,
  useMicPermissionChange
} from '../voice/micPermission'
import type { RecogniserConstructor } from '../voice/speech'
import { webSpeechEngine } from '../voice/speech'
import type { Session, VoiceError } from '../voice/types'
import type { CookCommand } from './commands'
import { parseCommand } from './commands'

/** The commands are English words, so the recogniser listens for English. */
export const COMMAND_LANG = 'en-AU'

const nothing = (): void => undefined

export const useCookVoice = (
  speech: RecogniserConstructor | null,
  onCommand: (command: CookCommand) => void
) => {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<VoiceError | null>(null)
  const session = useRef<Session | null>(null)
  const latest = useRef(onCommand)
  useEffect(() => {
    latest.current = onCommand
  })
  useEffect(() => () => session.current?.cancel(), [])
  useMicPermission()
  useMicPermissionChange((denied) => {
    if (denied) {
      session.current?.cancel()
      session.current = null
      setListening(false)
      setError('denied')
    } else {
      setError((previous) => (previous === 'denied' ? null : previous))
    }
  })

  const over = (): void => {
    session.current = null
    setListening(false)
  }

  const start = (Class: RecogniserConstructor): void => {
    if (micDenied()) {
      denyMic()
      setError('denied')
      return
    }
    setError(null)
    session.current = webSpeechEngine(Class)(COMMAND_LANG, {
      interim: nothing,
      level: nothing,
      download: nothing,
      transcribing: nothing,
      listening: () => setListening(true),
      final: (text) => {
        const command = parseCommand(text)
        if (command !== null) latest.current(command)
      },
      end: over,
      error: (kind) => {
        over()
        if (kind === 'denied') denyMic()
        setError(kind)
      }
    })
  }

  return {
    supported: speech !== null,
    listening,
    error,
    toggle: (): void => {
      if (session.current !== null) session.current.stop()
      else if (speech !== null) start(speech)
    }
  }
}
