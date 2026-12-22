import { catalogue } from '../../library/recipeLibrary'
import { captureSpoken } from '../../warroom/spoken'
import { commandFor, parseCommand } from '../commands'

describe('Feature: Voice command parser (A.15)', () => {
  it('Scenario: "add milk" and "search pasta" parse to their commands', () => {
    expect(parseCommand('add milk')).toEqual({ kind: 'add', term: 'milk' })
    expect(parseCommand('Search pasta.')).toEqual({
      kind: 'search',
      term: 'pasta'
    })
    expect(parseCommand('search for pasta')).toEqual({
      kind: 'search',
      term: 'pasta'
    })
    expect(parseCommand('add two carrots')).toEqual({
      kind: 'add',
      term: 'two carrots'
    })
  })

  it('Scenario: navigation names the page to go to', () => {
    expect(parseCommand('go to profile')).toEqual({
      kind: 'navigate',
      to: '/profile'
    })
    expect(parseCommand('open explore')).toEqual({
      kind: 'navigate',
      to: '/#explore'
    })
    expect(parseCommand('go to inventory')).toEqual({
      kind: 'navigate',
      to: '/#inventory'
    })
    expect(parseCommand('show cook')).toEqual({
      kind: 'navigate',
      to: '/#cook'
    })
    expect(parseCommand('go to the moon')).toEqual({
      kind: 'unknown',
      text: 'go to the moon'
    })
  })

  it('Scenario: anything without a command word is unknown', () => {
    expect(parseCommand('milk')).toEqual({ kind: 'unknown', text: 'milk' })
    expect(parseCommand('add')).toEqual({ kind: 'unknown', text: 'add' })
    expect(parseCommand('')).toEqual({ kind: 'unknown', text: '' })
  })
})

describe('Feature: Voice commands act on the list (A.15)', () => {
  const actions = () => ({
    add: jest.fn(),
    search: jest.fn(),
    navigate: jest.fn()
  })

  it('Scenario: a mocked "add milk" adds the milk the War room hears in "milk"', () => {
    const a = actions()
    const milk = captureSpoken('milk', catalogue)[0]?.item
    expect(milk).not.toBeNull()
    expect(commandFor('add milk', a, catalogue)).toEqual({
      kind: 'add',
      name: milk?.name
    })
    expect(a.add).toHaveBeenCalledTimes(1)
    expect(a.add).toHaveBeenCalledWith(milk)
    expect(a.search).not.toHaveBeenCalled()
  })

  it('Scenario: a mocked "search pasta" searches for pasta in Explore', () => {
    const a = actions()
    expect(commandFor('search pasta', a, catalogue)).toEqual({
      kind: 'search',
      term: 'pasta'
    })
    expect(a.search).toHaveBeenCalledWith('pasta')
    expect(a.navigate).toHaveBeenCalledWith('/#explore')
  })

  it('Scenario: navigation goes to the page', () => {
    const a = actions()
    expect(commandFor('go to profile', a)).toEqual({
      kind: 'navigate',
      to: '/profile'
    })
    expect(a.navigate).toHaveBeenCalledWith('/profile')
  })

  it('Scenario: an unknown command, or an add nothing matches, does nothing', () => {
    const a = actions()
    expect(commandFor('dance', a)).toEqual({ kind: 'unknown', text: 'dance' })
    expect(commandFor('add zzzz qqqq', a, catalogue)).toEqual({
      kind: 'notFound',
      term: 'zzzz qqqq'
    })
    expect(a.add).not.toHaveBeenCalled()
    expect(a.search).not.toHaveBeenCalled()
    expect(a.navigate).not.toHaveBeenCalled()
  })
})
