import { useApolloClient } from '@apollo/client'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { FC } from 'react'
import { translate } from '../i18n'
import { queuedCount, subscribeQueue } from '../utils/sync/offlineQueue'
import { replayQueue } from '../utils/sync/offlineReplay'

/**
 * B.9: pending-sync status. Shows how many changes are waiting in the offline queue,
 * replays them when the browser comes back online (and on mount when it is online),
 * and offers "Sync now". Loaded only while the `offlinesync` flag is on.
 */

let version = 0
const listeners = new Set<() => void>()

const bump = () => {
  version += 1
  listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  const stop = subscribeQueue(listener)
  return () => {
    listeners.delete(listener)
    stop()
  }
}

const snapshot = () => version

export const OfflineSyncStatus: FC = () => {
  const client = useApolloClient()
  useSyncExternalStore(subscribe, snapshot)
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setPending(await queuedCount())
    } catch {
      setFailed(true)
    }
  }, [])

  const sync = useCallback(async () => {
    setSyncing(true)
    try {
      if ((await queuedCount()) === 0) {
        setPending(0)
        setSyncing(false)
        return
      }
      const result = await replayQueue(client)
      setFailed(result.failed > 0)
    } catch {
      setFailed(true)
    }
    setSyncing(false)
    await refresh()
    bump()
  }, [client, refresh])

  useEffect(() => {
    void refresh()
    const stop = subscribeQueue(() => void refresh())
    const onOnline = () => void sync()
    window.addEventListener('online', onOnline)
    if (navigator.onLine) void sync()
    return () => {
      stop()
      window.removeEventListener('online', onOnline)
    }
  }, [refresh, sync])

  if (pending === 0) return null
  const message = failed
    ? translate('offlineSync.failed', { count: pending })
    : translate('offlineSync.waiting', { count: pending })
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(var(--safe-top)+4.75rem)] z-50 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-3 rounded-card px-4 py-2 text-center shadow-lg"
      style={{
        background: 'var(--color-surface)',
        color: 'var(--color-text-strong)'
      }}
    >
      <span>{message}</span>
      <button
        type="button"
        className="shrink-0 rounded-full border px-3 py-1 font-semibold underline"
        disabled={syncing}
        onClick={() => void sync()}
      >
        {translate('offlineSync.syncNow')}
      </button>
    </div>
  )
}
