/*
 * Micro-interactions (A.16), behind the `micro` flag. They reuse the War room tile's press
 * scale and the FAB label's entrance (#192); `motion-safe`/`motion-reduce` and the global
 * reduced-motion rule in index.css (#223) keep everything still when the device asks for it.
 */
import { useFlag } from '../flags/useFlag'

/** A button presses down slightly while held; not when the device asks for less motion. */
export const PRESS =
  'motion-safe:data-[pressed]:scale-[0.97] motion-reduce:data-[pressed]:scale-100'

/** An item that was just added to a list fades and rises in. */
export const ADD_IN = 'motion-safe:animate-label-in'

export const useMicro = (): boolean => useFlag('micro')
