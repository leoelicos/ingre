import { NotFoundError, ValidationError } from '../errors'
import { newPublicId } from '../test-utils/ids'
import { useTestDb } from '../test-utils/pg'
import { insertUser } from '../test-utils/users'
import { MealPlanApi } from './mealPlan'

jest.setTimeout(60000)

const sql = useTestDb()
const api = new MealPlanApi()

const users = async () => ({
  ada: await insertUser({ email: 'ada@example.com' }),
  bob: await insertUser({ email: 'bob@example.com' })
})

describe('Feature: Meal planning calendar, stored per user (A.13)', () => {
  it('Scenario: an entry is added to a day and read back in that week, in day order', async () => {
    const { ada } = await users()
    const a = await api.addEntry({
      userId: ada,
      day: '2026-12-16',
      libraryId: 'dahl'
    })
    await api.addEntry({ userId: ada, day: '2026-12-14', libraryId: 'dahl' })
    await api.addEntry({ userId: ada, day: '2026-12-30', libraryId: 'dahl' })
    expect(a).toEqual({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      day: '2026-12-16',
      libraryId: 'dahl'
    })
    const week = await api.getEntries({
      userId: ada,
      from: '2026-12-14',
      to: '2026-12-20'
    })
    expect(week.map((e) => e.day)).toEqual(['2026-12-14', '2026-12-16'])
  })

  it('Scenario: adding the same recipe to the same day twice keeps one entry', async () => {
    const { ada } = await users()
    const first = await api.addEntry({
      userId: ada,
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    const second = await api.addEntry({
      userId: ada,
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    expect(second._id).toBe(first._id)
    expect(
      await api.getEntries({
        userId: ada,
        from: '2026-12-14',
        to: '2026-12-14'
      })
    ).toHaveLength(1)
  })

  it('Scenario: an entry moves to another day, and a clash with one already there merges', async () => {
    const { ada } = await users()
    const entry = await api.addEntry({
      userId: ada,
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    const moved = await api.moveEntry({
      userId: ada,
      entryId: entry._id,
      day: '2026-12-15'
    })
    expect(moved).toEqual({ ...entry, day: '2026-12-15' })
    await api.addEntry({ userId: ada, day: '2026-12-16', libraryId: 'dahl' })
    const merged = await api.moveEntry({
      userId: ada,
      entryId: entry._id,
      day: '2026-12-16'
    })
    expect(merged.day).toBe('2026-12-16')
    expect(
      await api.getEntries({
        userId: ada,
        from: '2026-12-14',
        to: '2026-12-20'
      })
    ).toHaveLength(1)
  })

  it('Scenario: an entry is removed, and removing it twice is not found', async () => {
    const { ada } = await users()
    const entry = await api.addEntry({
      userId: ada,
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    await api.removeEntry({ userId: ada, entryId: entry._id })
    expect(
      await api.getEntries({
        userId: ada,
        from: '2026-12-14',
        to: '2026-12-20'
      })
    ).toEqual([])
    await expect(
      api.removeEntry({ userId: ada, entryId: entry._id })
    ).rejects.toThrow(NotFoundError)
  })

  it('Scenario: nobody can read, move or remove another user’s plan', async () => {
    const { ada, bob } = await users()
    const entry = await api.addEntry({
      userId: ada,
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    expect(
      await api.getEntries({
        userId: bob,
        from: '2026-12-14',
        to: '2026-12-20'
      })
    ).toEqual([])
    await expect(
      api.moveEntry({ userId: bob, entryId: entry._id, day: '2026-12-15' })
    ).rejects.toThrow(NotFoundError)
    await expect(
      api.removeEntry({ userId: bob, entryId: entry._id })
    ).rejects.toThrow(NotFoundError)
  })

  it('Scenario: bad days and recipe ids are refused', async () => {
    const { ada } = await users()
    for (const day of ['tomorrow', '2026-13-40', '2026-02-30', '']) {
      await expect(
        api.addEntry({ userId: ada, day, libraryId: 'dahl' })
      ).rejects.toThrow(ValidationError)
    }
    await expect(
      api.addEntry({ userId: ada, day: '2026-12-14', libraryId: '  ' })
    ).rejects.toThrow(ValidationError)
    await expect(
      api.addEntry({
        userId: ada,
        day: '2026-12-14',
        libraryId: 'x'.repeat(101)
      })
    ).rejects.toThrow(ValidationError)
    await expect(
      api.getEntries({ userId: ada, from: 'x', to: '2026-12-20' })
    ).rejects.toThrow(ValidationError)
    await expect(
      api.moveEntry({ userId: ada, entryId: 'abc', day: 'nope' })
    ).rejects.toThrow(ValidationError)
  })

  it('Scenario: an unknown user cannot add an entry', async () => {
    await expect(
      api.addEntry({
        userId: newPublicId(),
        day: '2026-12-14',
        libraryId: 'dahl'
      })
    ).rejects.toThrow(NotFoundError)
  })

  it('Scenario: a user’s plan goes with the user, and a day index exists', async () => {
    const { ada } = await users()
    await api.addEntry({ userId: ada, day: '2026-12-14', libraryId: 'dahl' })
    const idx = await sql().query(
      'select indexname from pg_indexes where tablename = $1',
      ['meal_plan_entries']
    )
    expect(idx.map((r) => r['indexname'])).toContain(
      'meal_plan_entries_day_idx'
    )
    await sql().exec('delete from users')
    const left = await sql().query(
      'select count(*)::int as n from meal_plan_entries'
    )
    expect(left[0]?.['n']).toBe(0)
  })
})
