import { useTestDb } from '../test-utils/pg'

/* B.16: an index on saved_recipes (recipe_id), used when a recipe is deleted. */

const sql = useTestDb()

const plan = async (query: string, params: unknown[] = []) =>
  (await sql().query('explain ' + query, params))
    .map((row) => String(row['QUERY PLAN']))
    .join('\n')

describe('B.16 database indexes', () => {
  it('adds saved_recipes_recipe_idx on saved_recipes (recipe_id)', async () => {
    const rows = await sql().query(
      'select indexdef from pg_indexes where tablename = $1 and indexname = $2',
      ['saved_recipes', 'saved_recipes_recipe_idx']
    )
    expect(rows).toHaveLength(1)
    expect(String(rows[0]?.['indexdef'])).toContain('(recipe_id)')
  })

  it('uses the index to find the saves of one recipe', async () => {
    await sql().exec('set enable_seqscan = off')
    try {
      const text = await plan(
        'select user_id from saved_recipes where recipe_id = $1',
        [1]
      )
      expect(text).toContain('saved_recipes_recipe_idx')
    } finally {
      await sql().exec('set enable_seqscan = on')
    }
  })

  it('keeps the existing indexes on frequent filter columns', async () => {
    const names = (
      await sql().query('select indexname from pg_indexes order by indexname')
    ).map((row) => String(row['indexname']))
    expect(names).toEqual(
      expect.arrayContaining([
        'recipe_ingredients_ingredient_idx',
        'recipes_library_id_idx',
        'users_email_lower_idx'
      ])
    )
  })
})
