import { act, renderHook } from '@testing-library/react'
import { APPEARANCE_KEY, readAppearance } from '../appearance'
import { useTheme } from '../useTheme'

describe('Feature: System-aware theming (A.10)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset['theme']
  })

  it('Scenario: nothing stored means "system", so the device setting decides', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('Scenario: a stored choice is read back', () => {
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ theme: 'dark', textSize: 100 })
    )
    expect(renderHook(() => useTheme()).result.current.theme).toBe('dark')
  })

  it('Scenario: choosing a theme applies it to the page and keeps it on the device', () => {
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setTheme('dark'))
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset['theme']).toBe('dark')
    expect(readAppearance().theme).toBe('dark')
    act(() => result.current.setTheme('system'))
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(readAppearance().theme).toBe('system')
  })

  it('Scenario: choosing a theme keeps the stored text size', () => {
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ theme: 'system', textSize: 150 })
    )
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setTheme('light'))
    expect(readAppearance()).toEqual({ theme: 'light', textSize: 150 })
  })

  it('Scenario: the stored appearance, text size included, is read back', () => {
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ theme: 'dark', textSize: 150 })
    )
    expect(renderHook(() => useTheme()).result.current.appearance).toEqual({
      theme: 'dark',
      textSize: 150
    })
  })

  it('Scenario: saving an appearance stores and applies the theme and text size together', () => {
    const { result } = renderHook(() => useTheme())
    act(() => result.current.saveAppearance({ theme: 'dark', textSize: 125 }))
    expect(result.current.theme).toBe('dark')
    expect(result.current.appearance).toEqual({ theme: 'dark', textSize: 125 })
    expect(document.documentElement.dataset['theme']).toBe('dark')
    expect(document.documentElement.style.fontSize).toBe('20px')
    expect(readAppearance()).toEqual({ theme: 'dark', textSize: 125 })
    act(() => result.current.saveAppearance({ theme: 'system', textSize: 100 }))
    expect(result.current.appearance).toEqual({
      theme: 'system',
      textSize: 100
    })
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(document.documentElement.style.fontSize).toBe('')
  })
})
