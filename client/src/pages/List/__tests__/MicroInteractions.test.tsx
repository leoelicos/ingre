import '@testing-library/jest-dom'
import { render } from '@testing-library/react'
import { HiddenNote } from '../Filters'
import {
  chip,
  openExplore,
  pick,
  pickInExplore,
  renderList
} from '../../../test/renderList'

const PRESS = 'motion-safe:data-[pressed]:scale-[0.97]'
const ADD = 'motion-safe:animate-label-in'
const pressed = () =>
  [...document.querySelectorAll<HTMLElement>('[class]')].filter((el) =>
    (el.getAttribute('class') ?? '').includes(PRESS)
  )

describe('Feature: Micro-interactions and delightful feedback (A.16)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: flag off, buttons have no new press class', () => {
    pick('dahl')
    renderList()
    expect(pressed()).toEqual([])
  })

  it('Scenario: flag on, buttons press down, and reduced motion keeps them still', () => {
    localStorage.setItem('ingre.flags', '["micro"]')
    pick('dahl')
    renderList()
    const found = pressed()
    expect(found.length).toBeGreaterThan(0)
    for (const el of found)
      expect(el.className).toContain('motion-reduce:data-[pressed]:scale-100')
  })

  it('Scenario: flag on, items on the page at load do not animate in', () => {
    localStorage.setItem('ingre.flags', '["micro"]')
    pick('dahl')
    renderList()
    expect(chip('onion').className).not.toContain(ADD)
  })
})

describe('Feature: list-add animation when a recipe is picked (A.16)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('ingre.flags', '["micro"]')
  })

  it('Scenario: chips that arrive with a newly picked recipe animate in', () => {
    renderList()
    openExplore()
    pickInExplore('Red lentil dahl')
    const animated = [
      ...document.querySelectorAll('[data-chip="chip"] , li[data-chip]')
    ].filter((el) => (el.getAttribute('class') ?? '').includes(ADD))
    expect(animated.length).toBeGreaterThan(0)
  })

  it('Scenario: HiddenNote Clear button presses down with micro flag on', () => {
    render(
      <HiddenNote
        hidden={2}
        onClear={() => {}}
      />
    )
    expect(pressed().length).toBeGreaterThan(0)
  })
})
