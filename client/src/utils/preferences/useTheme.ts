import { useState } from 'react'
import type { Theme } from './appearance'
import { applyAppearance, readAppearance, writeAppearance } from './appearance'

/**
 * The colour theme (A.10): "system" follows the device's prefers-color-scheme, "light" and
 * "dark" override it. The choice is kept on the device under the same key as Profile >
 * Preferences, and applied to <html> the same way, so the two always agree.
 */
export const useTheme = (): {
  readonly theme: Theme
  readonly setTheme: (theme: Theme) => void
} => {
  const [theme, setState] = useState<Theme>(() => readAppearance().theme)
  const setTheme = (next: Theme) => {
    const appearance = { ...readAppearance(), theme: next }
    writeAppearance(appearance)
    applyAppearance(appearance)
    setState(next)
  }
  return { theme, setTheme }
}
