/*
 * Dish stories: the seven catalogue fields (who, what, where, how, why, when,
 * disambiguation) from catalogue/recipe_library/recipes.json, written as small shards
 * under client/public/dishStories/<first character of the id>.json.
 *
 * The dish index (client/public/dishIndex.json) does not carry these fields, and the
 * library file is 80 MB, so the web app fetches only the shard for the dish being viewed.
 * Only dishes the dish view may show (authenticity score 3, 4 or 5) are included, and only
 * fields that hold text.
 *
 *   node scripts/build-dish-stories.mjs          write the shards
 *   node scripts/build-dish-stories.mjs --check  fail if the committed shards are stale
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(root, 'catalogue/recipe_library/recipes.json')
const OUT = join(root, 'client/public/dishStories')

export const STORY_FIELDS = ['who', 'what', 'where', 'how', 'why', 'when', 'disambiguation']

export const shardOf = (id) => id.slice(0, 1).toLowerCase()

export const buildShards = (rows) => {
  const shards = {}
  for (const row of rows) {
    if (![3, 4, 5].includes(row.authenticity_score)) continue
    if (typeof row.id !== 'string' || !/^[a-z0-9]/.test(row.id)) continue
    const story = {}
    for (const field of STORY_FIELDS) {
      const value = row[field]
      if (typeof value === 'string' && value.trim() !== '') story[field] = value.trim()
    }
    if (Object.keys(story).length === 0) continue
    const shard = shardOf(row.id)
    shards[shard] = shards[shard] ?? {}
    shards[shard][row.id] = story
  }
  const files = {}
  for (const shard of Object.keys(shards).sort()) {
    const sorted = {}
    for (const id of Object.keys(shards[shard]).sort()) sorted[id] = shards[shard][id]
    files[shard + '.json'] = JSON.stringify(sorted)
  }
  return files
}

const main = () => {
  const rows = JSON.parse(readFileSync(SOURCE, 'utf8'))
  const files = buildShards(rows)
  if (process.argv.includes('--check')) {
    let current = []
    try {
      current = readdirSync(OUT).filter((name) => name.endsWith('.json'))
    } catch {
      current = []
    }
    const stale =
      current.length !== Object.keys(files).length ||
      Object.entries(files).some(([name]) => {
        try {
          return readFileSync(join(OUT, name), 'utf8') !== files[name]
        } catch {
          return true
        }
      })
    if (stale) {
      console.error('client/public/dishStories is stale: run node scripts/build-dish-stories.mjs')
      process.exit(1)
    }
    console.log('dish stories are up to date')
    return
  }
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, name), text)
  console.log('wrote ' + Object.keys(files).length + ' dish story shards')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
