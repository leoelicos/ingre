import { useState } from 'react'
import type { Appearance, Theme } from './appearance'
import { applyAppearance, readAppearance, writeAppearance } from './appearance'

/**
 * The colour theme (A.10): "system" follows the device's prefers-color-scheme, "light" and
 * "dark" override it. The choice is kept on the device under the same key as Profile >
 * Preferences, and applied to <html> the same way, so the two always agree.
 * Profile > Preferences reads and saves through this hook, so it is the one place that
 * writes the appearance.
 */
export const useTheme = (): {
  readonly theme: Theme
  /** the stored theme and text size, as last read or saved through this hook */
  readonly appearance: Appearance
  readonly setTheme: (theme: Theme) => void
  /** stores and applies a theme and text size together (Profile > Preferences saves this way) */
  readonly saveAppearance: (appearance: Appearance) => void
} => {
  const [appearance, setAppearance] = useState<Appearance>(() =>
    readAppearance()
  )
  const saveAppearance = (next: Appearance) => {
    writeAppearance(next)
    applyAppearance(next)
    setAppearance(next)
  }
  const setTheme = (next: Theme) => {
    saveAppearance({ ...readAppearance(), theme: next })
  }
  return { theme: appearance.theme, appearance, setTheme, saveAppearance }
}
