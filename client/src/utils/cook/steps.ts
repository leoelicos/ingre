/* Cook mode (A.2): which step is showing. */
import type { CookCommand } from './commands'

export interface CookState {
  readonly index: number
  /** how many times "repeat" was asked; it changes so the step is announced again */
  readonly repeats: number
}

export const initialCook: CookState = { index: 0, repeats: 0 }

export const cookReducer = (
  state: CookState,
  action: { readonly type: CookCommand; readonly steps: number }
): CookState => {
  switch (action.type) {
    case 'next':
      return { ...state, index: Math.min(state.index + 1, action.steps - 1) }
    case 'previous':
      return { ...state, index: Math.max(state.index - 1, 0) }
    case 'repeat':
      return { ...state, repeats: state.repeats + 1 }
  }
}
