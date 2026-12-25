import type { FC } from 'react'
import { useState, useSyncExternalStore } from 'react'
import { Button } from 'react-aria-components'
import { useT } from '../../i18n'
import type { Flag } from '../../utils/flags/flags'
import {
  deviceFlags,
  resetFlags,
  resolveFlags,
  serverFlags,
  setFlag,
  subscribeFlags,
  turnedOffFlags
} from '../../utils/flags/flags'
import type { FeatureGroup } from './featureGroups'
import { FEATURE_GROUPS, GROUPED_FLAGS } from './featureGroups'
import { Tabs } from './Tabs'

/*
 * Settings, Features tab: every feature flag as a switch the person turns on or off,
 * grouped into sub-tabs (Cooking & Recipes, Pantry & Lists, Sync & Offline, UI & Extras).
 * Choices are kept on this device and apply at once, everywhere in the app.
 */

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'

interface Snapshot {
  readonly on: readonly Flag[]
  readonly server: readonly Flag[]
  readonly off: readonly Flag[]
  readonly chosen: boolean
}

let cached: { key: string; value: Snapshot } | null = null

/** The flags as they stand; the same object until something changes. */
export const readFeatureSnapshot = (): Snapshot => {
  const on = resolveFlags()
  const server = serverFlags()
  const off = turnedOffFlags()
  const chosen = deviceFlags().length > 0 || off.length > 0
  const key = JSON.stringify([on, server, off, chosen])
  if (cached === null || cached.key !== key)
    cached = { key, value: { on, server, off, chosen } }
  return cached.value
}

const FlagSwitch: FC<{ flag: Flag; snapshot: Snapshot }> = ({
  flag,
  snapshot
}) => {
  const t = useT()
  const on = snapshot.on.includes(flag)
  const fromServer =
    snapshot.server.includes(flag) && !snapshot.off.includes(flag)
  const nameId = `feature-${flag}-name`
  const descriptionId = `feature-${flag}-description`
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border py-3 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-1">
        <span
          id={nameId}
          className="font-semibold text-text"
        >
          {t(`settings.flags.${flag}.name`)}
        </span>
        <span
          id={descriptionId}
          className="text-sm text-text-secondary"
        >
          {t(`settings.flags.${flag}.description`)}
        </span>
        {fromServer && (
          <span className="text-sm text-text-secondary">
            {t('settings.features.fromServer')}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={nameId}
        aria-describedby={descriptionId}
        onClick={() => setFlag(flag, !on)}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-2 rounded-pill border border-border bg-surface px-3 font-semibold text-text aria-checked:border-primary aria-checked:bg-chip-active focus-visible:focus-ring"
      >
        <span
          aria-hidden="true"
          className="inline-block h-3 w-3 rounded-pill border-2 border-current"
        />
        {on ? t('settings.features.on') : t('settings.features.off')}
      </button>
    </li>
  )
}

const Group: FC<{ group: FeatureGroup; snapshot: Snapshot }> = ({
  group,
  snapshot
}) => (
  <ul className="m-0 flex list-none flex-col p-0">
    {GROUPED_FLAGS[group].map((flag) => (
      <FlagSwitch
        key={flag}
        flag={flag}
        snapshot={snapshot}
      />
    ))}
  </ul>
)

export const FeaturesSettings: FC = () => {
  const t = useT()
  const snapshot = useSyncExternalStore(
    subscribeFlags,
    readFeatureSnapshot,
    readFeatureSnapshot
  )
  const [group, setGroup] = useState<FeatureGroup>('cooking')
  const [message, setMessage] = useState('')
  const panels = {
    cooking: (
      <Group
        group="cooking"
        snapshot={snapshot}
      />
    ),
    pantry: (
      <Group
        group="pantry"
        snapshot={snapshot}
      />
    ),
    sync: (
      <Group
        group="sync"
        snapshot={snapshot}
      />
    ),
    extras: (
      <Group
        group="extras"
        snapshot={snapshot}
      />
    )
  }
  return (
    <section
      aria-labelledby="settings-features"
      className={CARD}
    >
      <h2
        id="settings-features"
        className="m-0 text-xl font-semibold text-text"
      >
        {t('settings.features.title')}
      </h2>
      <p className="m-0 text-text">{t('settings.features.intro')}</p>
      <Tabs
        label={t('settings.features.groups')}
        tabs={FEATURE_GROUPS.map((id) => ({
          id,
          label: t(`settings.features.group.${id}`)
        }))}
        selected={group}
        onSelect={setGroup}
        panels={panels}
      />
      <div>
        <Button
          onPress={() => {
            resetFlags()
            setMessage(t('settings.features.resetDone'))
          }}
          className={BUTTON}
        >
          {t('settings.features.reset')}
        </Button>
      </div>
      <p
        role="status"
        className="m-0 font-semibold text-text"
      >
        {message}
      </p>
    </section>
  )
}
