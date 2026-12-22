import '@testing-library/jest-dom'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing'
import type { MockedResponse } from '@apollo/client/testing'
import { axe, toHaveNoViolations } from 'jest-axe'
import {
  ADD_MEAL_PLAN_ENTRY,
  MOVE_MEAL_PLAN_ENTRY,
  REMOVE_MEAL_PLAN_ENTRY
} from '../../../lib/apollo/graphQL/mutations'
import { GET_MEAL_PLAN } from '../../../lib/apollo/graphQL/queries'
import { setLocale } from '../../../i18n'
import { renderList } from '../../../test/renderList'
import { PLAN_KEY } from '../../../utils/planner/planner'
import { MealPlanner, dayLabel } from '../MealPlanner'

expect.extend(toHaveNoViolations)

const TODAY = '2026-12-16' // a Wednesday; the week is 14 to 20 December
const DAHL = 'Red lentil dahl'

const view = (loggedIn = false, mocks: MockedResponse[] = []) =>
  render(
    <MockedProvider mocks={mocks}>
      <MealPlanner
        loggedIn={loggedIn}
        today={TODAY}
      />
    </MockedProvider>
  )

const dayBox = (day: string) =>
  screen.getByRole('group', { name: dayLabel(day) })

const stored = () => JSON.parse(localStorage.getItem(PLAN_KEY) ?? '[]')

/** A drag with a DataTransfer that remembers what was set. */
const transfer = () => {
  const data = new Map<string, string>()
  return {
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: '',
    dropEffect: ''
  }
}

describe('Feature: Meal planning calendar, signed out (A.13)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: a weekly view of seven days, Monday first', () => {
    view()
    const week = screen.getByRole('region', { name: 'Meal planner' })
    const days = within(week).getAllByRole('group')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveAccessibleName(dayLabel('2026-12-14'))
    expect(days[6]).toHaveAccessibleName(dayLabel('2026-12-20'))
  })

  it('Scenario: dragging a recipe onto a day plans it, and a reload restores it', () => {
    const first = view()
    const dt = transfer()
    fireEvent.dragStart(
      within(screen.getByRole('list', { name: 'Recipes to plan' })).getByText(
        DAHL
      ),
      { dataTransfer: dt }
    )
    fireEvent.dragOver(dayBox('2026-12-17'), { dataTransfer: dt })
    fireEvent.drop(dayBox('2026-12-17'), { dataTransfer: dt })
    expect(within(dayBox('2026-12-17')).getByText(DAHL)).toBeInTheDocument()
    expect(stored()).toEqual([
      { id: expect.any(String), day: '2026-12-17', libraryId: 'dahl' }
    ])
    first.unmount()
    view()
    expect(within(dayBox('2026-12-17')).getByText(DAHL)).toBeInTheDocument()
  })

  it('Scenario: dragging a planned meal to another day moves it', () => {
    view()
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-14' }
    })
    const dt = transfer()
    fireEvent.dragStart(within(dayBox('2026-12-14')).getByText(DAHL), {
      dataTransfer: dt
    })
    fireEvent.drop(dayBox('2026-12-18'), { dataTransfer: dt })
    expect(within(dayBox('2026-12-14')).queryByText(DAHL)).toBeNull()
    expect(within(dayBox('2026-12-18')).getByText(DAHL)).toBeInTheDocument()
  })

  it('Scenario: a drop that carries nothing usable does nothing', () => {
    view()
    const dt = transfer()
    fireEvent.drop(dayBox('2026-12-17'), { dataTransfer: dt })
    dt.setData('text/plain', 'not json')
    fireEvent.drop(dayBox('2026-12-17'), { dataTransfer: dt })
    dt.setData('text/plain', JSON.stringify({ kind: 'other' }))
    fireEvent.drop(dayBox('2026-12-17'), { dataTransfer: dt })
    dt.setData('text/plain', 'null')
    fireEvent.drop(dayBox('2026-12-17'), { dataTransfer: dt })
    expect(stored()).toEqual([])
  })

  it('Scenario: the keyboard does the same without dragging: choose a day to plan, move or remove', () => {
    view()
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-15' }
    })
    const box = within(dayBox('2026-12-15'))
    fireEvent.change(box.getByLabelText(`Move ${DAHL} to`), {
      target: { value: '2026-12-19' }
    })
    expect(within(dayBox('2026-12-19')).getByText(DAHL)).toBeInTheDocument()
    fireEvent.click(
      within(dayBox('2026-12-19')).getByRole('button', {
        name: `Remove ${DAHL} from ${dayLabel('2026-12-19')}`
      })
    )
    expect(document.querySelector('[data-planned]')).toBeNull()
    expect(stored()).toEqual([])
    // an empty choice does nothing
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '' }
    })
    expect(stored()).toEqual([])
  })

  it('Scenario: a stored meal whose recipe is no longer in the library still shows, by its id', () => {
    localStorage.setItem(
      PLAN_KEY,
      JSON.stringify([{ id: 'e1', day: '2026-12-15', libraryId: 'retired' }])
    )
    view()
    expect(within(dayBox('2026-12-15')).getByText('retired')).toBeVisible()
  })

  it('Scenario: day names follow the app language', () => {
    expect(dayLabel('2026-12-16')).toBe('Wednesday 16 December')
    act(() => setLocale('ja'))
    try {
      expect(dayLabel('2026-12-16')).toContain('水曜日')
    } finally {
      act(() => setLocale('en'))
    }
  })

  it('Scenario: next and previous week show other days and keep the plan', () => {
    view()
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-14' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect(
      screen.getByRole('group', { name: dayLabel('2026-12-21') })
    ).toBeInTheDocument()
    expect(document.querySelector('[data-planned]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(within(dayBox('2026-12-14')).getByText(DAHL)).toBeInTheDocument()
  })

  it('Scenario: no axe violations, with a planned meal', async () => {
    const { container } = view()
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-14' }
    })
    expect(await axe(container)).toHaveNoViolations()
  })
})

const ENTRY = {
  __typename: 'MealPlanEntry',
  _id: 'e1',
  day: '2026-12-15',
  libraryId: 'dahl'
}
const range = { from: '2026-12-14', to: '2026-12-20' }
const planQuery = (entries: object[]): MockedResponse => ({
  request: { query: GET_MEAL_PLAN, variables: range },
  result: { data: { getMealPlan: entries } }
})

describe('Feature: Meal planning calendar, signed in, saved by mutation (A.13)', () => {
  beforeEach(() => localStorage.clear())

  it('Scenario: the saved plan loads from the server and nothing is written to the device', async () => {
    view(true, [planQuery([ENTRY])])
    expect(
      await within(dayBox('2026-12-15')).findByText(DAHL)
    ).toBeInTheDocument()
    expect(localStorage.getItem(PLAN_KEY)).toBeNull()
  })

  it('Scenario: planning a meal calls the add mutation, then shows the server’s plan', async () => {
    let added = false
    const add: MockedResponse = {
      request: {
        query: ADD_MEAL_PLAN_ENTRY,
        variables: { day: '2026-12-15', libraryId: 'dahl' }
      },
      result: () => {
        added = true
        return { data: { addMealPlanEntry: ENTRY } }
      }
    }
    view(true, [planQuery([]), add, planQuery([ENTRY])])
    await screen.findByLabelText(`Plan ${DAHL} for`)
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-15' }
    })
    expect(
      await within(dayBox('2026-12-15')).findByText(DAHL)
    ).toBeInTheDocument()
    expect(added).toBe(true)
  })

  it('Scenario: moving and removing call their mutations', async () => {
    const calls: string[] = []
    const move: MockedResponse = {
      request: {
        query: MOVE_MEAL_PLAN_ENTRY,
        variables: { id: 'e1', day: '2026-12-18' }
      },
      result: () => {
        calls.push('move')
        return { data: { moveMealPlanEntry: { ...ENTRY, day: '2026-12-18' } } }
      }
    }
    const remove: MockedResponse = {
      request: { query: REMOVE_MEAL_PLAN_ENTRY, variables: { id: 'e1' } },
      result: () => {
        calls.push('remove')
        return { data: { removeMealPlanEntry: true } }
      }
    }
    const moved = { ...ENTRY, day: '2026-12-18' }
    view(true, [
      planQuery([ENTRY]),
      move,
      planQuery([moved]),
      remove,
      planQuery([])
    ])
    const box = await screen.findByRole('group', {
      name: dayLabel('2026-12-15')
    })
    await within(box).findByText(DAHL)
    fireEvent.change(within(box).getByLabelText(`Move ${DAHL} to`), {
      target: { value: '2026-12-18' }
    })
    expect(
      await within(dayBox('2026-12-18')).findByText(DAHL)
    ).toBeInTheDocument()
    fireEvent.click(
      within(dayBox('2026-12-18')).getByRole('button', {
        name: `Remove ${DAHL} from ${dayLabel('2026-12-18')}`
      })
    )
    await waitFor(() => expect(calls).toEqual(['move', 'remove']))
    await waitFor(() =>
      expect(within(dayBox('2026-12-18')).queryByText(DAHL)).toBeNull()
    )
  })

  it('Scenario: a failed save says so', async () => {
    const add: MockedResponse = {
      request: {
        query: ADD_MEAL_PLAN_ENTRY,
        variables: { day: '2026-12-15', libraryId: 'dahl' }
      },
      error: new Error('offline')
    }
    view(true, [planQuery([]), add])
    await screen.findByLabelText(`Plan ${DAHL} for`)
    fireEvent.change(screen.getByLabelText(`Plan ${DAHL} for`), {
      target: { value: '2026-12-15' }
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save your meal plan.'
    )
  })
})

describe('Feature: the planner is behind the planner flag (A.13)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: the list page shows it only with the flag on', async () => {
    const first = renderList()
    expect(screen.queryByRole('region', { name: 'Meal planner' })).toBeNull()
    first.unmount()
    window.history.pushState({}, '', '/?flags=planner')
    renderList()
    expect(
      await screen.findByRole('region', { name: 'Meal planner' })
    ).toBeInTheDocument()
  })
})
