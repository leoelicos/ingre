import '@testing-library/jest-dom'
import { act, screen } from '@testing-library/react'
import { FIRST_RUN_KEY } from '../utils/firstRun/firstRun'

/* No module mocks: the real entry point mounts the real app into #root. */
describe('index', () => {
  it('mounts the app into #root', async () => {
    localStorage.setItem(FIRST_RUN_KEY, '"done"')
    document.body.innerHTML = '<div id="root"></div>'
    window.history.pushState({}, '', '/')
    await act(async () => {
      jest.isolateModules(() => {
        require('../index')
      })
    })
    expect(
      await screen.findByRole('heading', { name: /shopping list/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toBeVisible()
  })
})
