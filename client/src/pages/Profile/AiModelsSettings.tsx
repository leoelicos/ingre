import type { FC } from 'react'
import { useEffect, useSyncExternalStore } from 'react'
import { Button } from 'react-aria-components'
import { useT } from '../../i18n'
import { PHOTO_MODEL } from '../../utils/photoscan/scan'
import {
  downloadPhotoModel,
  modelState,
  refreshModelState,
  removePhotoModel,
  subscribeModelState
} from '../../utils/photoscan/modelStore'

/*
 * Settings, AI & Models tab: the on-device photo model (A.1). Shows whether it is on this
 * device, downloads it only when the person presses Download, shows the progress, and
 * removes it again. The photo itself never leaves the device.
 */

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'

export const AiModelsSettings: FC = () => {
  const t = useT()
  const state = useSyncExternalStore(
    subscribeModelState,
    modelState,
    modelState
  )
  useEffect(() => {
    void refreshModelState()
  }, [])
  const megabytes = PHOTO_MODEL.megabytes
  return (
    <section
      aria-labelledby="settings-ai"
      className={CARD}
    >
      <h2
        id="settings-ai"
        className="m-0 text-xl font-semibold text-text"
      >
        {t('settings.ai.title')}
      </h2>
      <h3 className="m-0 text-lg font-semibold text-text">
        {t('settings.ai.photoModel')}
      </h3>
      <p className="m-0 text-text">{t('settings.ai.intro', { megabytes })}</p>
      <p className="m-0 text-text">{t('settings.ai.privacy')}</p>
      <p
        role="status"
        className="m-0 font-semibold text-text"
      >
        {state.kind === 'checking' && t('settings.ai.checking')}
        {state.kind === 'missing' && t('settings.ai.missing')}
        {state.kind === 'downloading' &&
          t('settings.ai.downloading', {
            percent: Math.round(state.progress * 100)
          })}
        {state.kind === 'ready' && t('settings.ai.ready')}
        {state.kind === 'failed' && t('settings.ai.failed')}
      </p>
      {state.kind === 'downloading' && (
        <progress
          aria-label={t('settings.ai.progress')}
          max={100}
          value={Math.round(state.progress * 100)}
          className="w-full"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {(state.kind === 'missing' || state.kind === 'failed') && (
          <Button
            onPress={() => void downloadPhotoModel()}
            className={BUTTON}
          >
            {state.kind === 'failed'
              ? t('settings.ai.retry')
              : t('settings.ai.download', { megabytes })}
          </Button>
        )}
        {state.kind === 'ready' && (
          <Button
            onPress={() => void removePhotoModel()}
            className={BUTTON}
          >
            {t('settings.ai.remove')}
          </Button>
        )}
      </div>
      <p className="m-0 text-sm text-text-secondary">
        {t('settings.ai.permission')}
      </p>
    </section>
  )
}
