import { parseCommand } from '../commands'

/* Cook mode (A.2): the words that move through the steps. */

describe('parseCommand', () => {
  it.each([
    ['next', 'next'],
    ['Next', 'next'],
    ['next step please', 'next'],
    ['previous', 'previous'],
    ['Previous step', 'previous'],
    ['repeat', 'repeat'],
    ['repeat that', 'repeat']
  ])('hears %j as %s', (said, command) => {
    expect(parseCommand(said)).toBe(command)
  })

  it('hears the same command said twice as that command', () => {
    expect(parseCommand('next next')).toBe('next')
  })

  it('hears nothing in other talk', () => {
    expect(parseCommand('stir the pot')).toBeNull()
    expect(parseCommand('')).toBeNull()
    expect(parseCommand('nextdoor')).toBeNull()
  })

  it('does not guess when two different commands are said', () => {
    expect(parseCommand('next previous')).toBeNull()
  })
})
