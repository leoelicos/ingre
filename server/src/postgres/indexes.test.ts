import { useTestDb } from '../test-utils/pg'

/* B.16 + 0015 query performance indexes. */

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

describe('0015 query performance indexes', () => {
  const expectedIndexes = [
    'saved_recipes_user_position_idx',
    'inventory_items_user_id_idx',
    'inventory_items_user_expires_idx',
    'import_jobs_running_started_at_idx',
    'import_jobs_user_active_idx',
    'passkey_challenges_expires_at_idx',
    'analytics_events_occurred_at_idx',
    'tickets_recipe_idx',
    'ingredients_category_idx',
    'recipe_ingredients_category_idx',
    'household_items_added_by_idx'
  ]

  it('creates all additive performance and foreign-key indexes', async () => {
    const names = (
      await sql().query(
        'select indexname from pg_indexes where schemaname = $1',
        ['public']
      )
    ).map((row) => String(row['indexname']))
    expect(names).toEqual(expect.arrayContaining(expectedIndexes))
  })

  it('uses composite and partial indexes on hot query paths', async () => {
    await sql().exec('set enable_seqscan = off')
    try {
      expect(
        await plan(
          'select recipe_id from saved_recipes where user_id = $1 order by position',
          [1]
        )
      ).toContain('saved_recipes_user_position_idx')

      expect(
        await plan(
          'select public_id from inventory_items where user_id = $1 order by id',
          [1]
        )
      ).toContain('inventory_items_user_id_idx')

      expect(
        await plan(
          'select public_id from inventory_items where user_id = $1 and expires_at is not null order by expires_at',
          [1]
        )
      ).toContain('inventory_items_user_expires_idx')

      expect(
        await plan(
          "select id from import_jobs where status = 'running' and started_at < now()"
        )
      ).toContain('import_jobs_running_started_at_idx')

      expect(
        await plan(
          "select count(*) from import_jobs where user_id = $1 and status in ('queued', 'running')",
          [1]
        )
      ).toContain('import_jobs_user_active_idx')

      expect(
        await plan(
          'select challenge from passkey_challenges where expires_at <= now()'
        )
      ).toContain('passkey_challenges_expires_at_idx')

      expect(
        await plan('select id from tickets where recipe_id = $1', [1])
      ).toContain('tickets_recipe_idx')

      expect(
        await plan(
          'select id from analytics_events where occurred_at >= now() - interval \'7 days\''
        )
      ).toContain('analytics_events_occurred_at_idx')
    } finally {
      await sql().exec('set enable_seqscan = on')
    }
  })
})
