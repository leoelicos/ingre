import type { ChangeEvent, FC } from 'react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import { useT } from '../../i18n'
import type { LibraryIngredient } from '../../types/library'
import { allowModel, modelAllowed } from '../../utils/photoscan/consent'
import type { Scanner } from '../../utils/photoscan/scan'
import { PHOTO_MODEL, scanPhoto } from '../../utils/photoscan/scan'
import type { Suggestion } from '../../utils/photoscan/suggest'
import { resolveNames, suggest } from '../../utils/photoscan/suggest'
import { ConfirmList } from './ConfirmList'

/*
 * Photo scan (A.1), inside the Extra sheet and behind the photoscan flag. A photo from the
 * camera or the files goes to a free model that runs on this device; it suggests items, the
 * person checks and edits them, and only a press on "Add … to Extra" adds anything. The
 * model is downloaded only after the person agrees. Typing items always works, with or
 * without a photo, and when the scan fails.
 */

type Step =
  | { readonly kind: 'ready' }
  | { readonly kind: 'ask'; readonly photo: File }
  | { readonly kind: 'working'; readonly progress: number | null }

const PICK =
  'inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-control border border-text-secondary px-3 font-semibold text-text peer-focus-visible:focus-ring'
const BUTTON =
  'inline-flex min-h-[44px] items-center justify-center rounded-control border border-text-secondary px-3 font-semibold text-text data-[focus-visible]:focus-ring'

const PhotoInput: FC<{
  label: string
  capture: boolean
  onPick: (photo: File) => void
}> = ({ label, capture, onPick }) => {
  const change = (event: ChangeEvent<HTMLInputElement>): void => {
    const photo = event.target.files?.[0]
    event.target.value = ''
    if (photo?.type.startsWith('image/')) onPick(photo)
  }
  return (
    <label className="inline-flex">
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: 'environment' } : {})}
        onChange={change}
        className="peer sr-only"
      />
      <span className={PICK}>{label}</span>
    </label>
  )
}

export const PhotoScanPanel: FC<{
  onAdd: (item: LibraryIngredient) => void
  scan?: Scanner
}> = ({ onAdd, scan = scanPhoto }) => {
  const t = useT()
  const [step, setStep] = useState<Step>({ kind: 'ready' })
  const [suggestions, setSuggestions] = useState<readonly Suggestion[]>([])
  const [round, setRound] = useState(0)
  const [message, setMessage] = useState('')

  const run = async (photo: File): Promise<void> => {
    setMessage(t('photoscan.working'))
    setStep({ kind: 'working', progress: null })
    try {
      const found = suggest(
        await scan(photo, (progress) => setStep({ kind: 'working', progress }))
      )
      setSuggestions(found)
      setMessage(found.length === 0 ? t('photoscan.none') : '')
    } catch {
      setSuggestions([])
      setMessage(t('photoscan.failed'))
    }
    setRound((current) => current + 1)
    setStep({ kind: 'ready' })
  }

  const picked = (photo: File): void => {
    if (modelAllowed()) void run(photo)
    else setStep({ kind: 'ask', photo })
  }

  const confirm = (names: string[]): void => {
    const { found, unknown } = resolveNames(names)
    found.forEach((item) => onAdd(item))
    setMessage(
      [
        found.length > 0 ? t('photoscan.added', { count: found.length }) : '',
        unknown.length > 0
          ? t('photoscan.unknown', { names: unknown.join(', ') })
          : ''
      ]
        .filter((part) => part !== '')
        .join(' ')
    )
    setSuggestions([])
    setRound((current) => current + 1)
  }

  return (
    <section
      aria-labelledby="photoscan-title"
      className="flex flex-col gap-3"
    >
      <h3
        id="photoscan-title"
        className="m-0 text-base font-bold"
      >
        {t('photoscan.title')}
      </h3>
      <p className="m-0 text-sm text-text-secondary">{t('photoscan.intro')}</p>
      <p className="m-0 text-sm text-text-secondary">
        {t('photoscan.privacy')}
      </p>
      {step.kind === 'ask' && (
        <div className="flex flex-col gap-2">
          <p className="m-0">
            {t('photoscan.consent', { megabytes: PHOTO_MODEL.megabytes })}
          </p>
          <div className="flex gap-2">
            <Button
              onPress={() => {
                allowModel()
                void run(step.photo)
              }}
              className={BUTTON}
            >
              {t('photoscan.consentYes')}
            </Button>
            <Button
              onPress={() => setStep({ kind: 'ready' })}
              className={BUTTON}
            >
              {t('photoscan.consentNo')}
            </Button>
          </div>
        </div>
      )}
      {step.kind === 'working' && step.progress !== null && (
        <progress
          aria-label={t('photoscan.downloading')}
          max={100}
          value={Math.round(step.progress * 100)}
          className="w-full"
        />
      )}
      <p
        role="status"
        className="m-0 text-sm"
      >
        {message}
      </p>
      {step.kind === 'ready' && (
        <>
          <div className="flex flex-wrap gap-2">
            <PhotoInput
              label={t('photoscan.take')}
              capture
              onPick={picked}
            />
            <PhotoInput
              label={t('photoscan.choose')}
              capture={false}
              onPick={picked}
            />
          </div>
          <ConfirmList
            key={round}
            initial={suggestions}
            onConfirm={confirm}
          />
        </>
      )}
    </section>
  )
}
