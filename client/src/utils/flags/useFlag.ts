import { useCallback, useSyncExternalStore } from 'react'
import type { Flag } from './flags'
import { isEnabled, resolveFlags, subscribeFlags } from './flags'

/**
 * Whether a feature flag is on for this device. Follows Settings: turning the flag
 * on or off there updates every mounted reader at once, without a reload.
 */
export const useFlag = (flag: Flag): boolean => {
  const read = useCallback(() => isEnabled(flag, resolveFlags()), [flag])
  return useSyncExternalStore(subscribeFlags, read, read)
}
