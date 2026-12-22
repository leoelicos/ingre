import { cookReducer, initialCook } from '../steps'

/* Cook mode (A.2): which step is showing. */

const run = (...types: ('next' | 'previous' | 'repeat')[]) =>
  types.reduce(
    (state, type) => cookReducer(state, { type, steps: 3 }),
    initialCook
  )

describe('cookReducer', () => {
  it('starts on the first step', () => {
    expect(initialCook.index).toBe(0)
  })

  it('moves forward and back', () => {
    expect(run('next', 'next').index).toBe(2)
    expect(run('next', 'next', 'previous').index).toBe(1)
  })

  it('stops at the first and the last step', () => {
    expect(run('previous').index).toBe(0)
    expect(run('next', 'next', 'next', 'next').index).toBe(2)
  })

  it('repeat stays on the step and counts, so it can be said again', () => {
    const once = run('next', 'repeat')
    expect(once.index).toBe(1)
    expect(once.repeats).toBe(1)
    expect(run('repeat', 'repeat').repeats).toBe(2)
  })
})
