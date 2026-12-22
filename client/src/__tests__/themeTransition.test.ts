import { readFileSync } from 'fs'
import { join } from 'path'

const css = readFileSync(join(__dirname, '../index.css'), 'utf8')

describe('Feature: Smooth theme transition (A.10)', () => {
  it('Scenario: the page fades its background and text colours when the theme changes', () => {
    const body = /body \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(body).toMatch(
      /transition:\s*background-color 200ms ease-out,\s*color 200ms ease-out/
    )
  })

  it('Scenario: reduced motion still switches the transition off', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*transition-duration: 0s !important/
    )
  })
})
