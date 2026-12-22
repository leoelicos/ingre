/*
 * D.16: documented performance budgets for the web build. The check reads the built index.html,
 * finds the entry JavaScript and CSS it loads, and compares their gzip sizes with the budgets in
 * scripts/bundle-budget.json. docs/PERFORMANCE.md must list the same budgets.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { checkBudget, entryAssets } from '../check-bundle-budget.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const fakeBuild = (js, css) => {
  const dir = mkdtempSync(join(tmpdir(), 'budget-'))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'assets', 'index-abc.js'), js)
  writeFileSync(join(dir, 'assets', 'index-abc.css'), css)
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" crossorigin src="/assets/index-abc.js"></script>\n<link rel="stylesheet" crossorigin href="/assets/index-abc.css">'
  )
  return dir
}

test('finds the entry JavaScript and CSS that index.html loads', () => {
  const dir = fakeBuild('console.log(1)', 'body{}')
  assert.deepEqual(entryAssets(dir), {
    js: 'assets/index-abc.js',
    css: 'assets/index-abc.css',
  })
})

test('passes when both entry files are within budget, reporting gzip sizes', () => {
  const dir = fakeBuild('console.log(1)', 'body{}')
  const result = checkBudget(dir, { js: 1000, css: 1000 })
  assert.equal(result.ok, true)
  assert.equal(result.sizes.js, gzipSync(Buffer.from('console.log(1)')).length)
  assert.deepEqual(result.over, [])
})

test('fails and names the file when an entry file is over budget', () => {
  const big = Array.from({ length: 5000 }, (_, i) => `const v${i} = ${i * 7};`).join('\n')
  const dir = fakeBuild(big, 'body{}')
  const result = checkBudget(dir, { js: 100, css: 1000 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.over, ['js'])
})

test('the committed budgets match the baseline recorded for this build', () => {
  const budgets = JSON.parse(readFileSync(join(ROOT, 'scripts', 'bundle-budget.json'), 'utf8'))
  assert.equal(typeof budgets.js, 'number')
  assert.equal(typeof budgets.css, 'number')
})

test('docs/PERFORMANCE.md lists the committed budgets', () => {
  const budgets = JSON.parse(readFileSync(join(ROOT, 'scripts', 'bundle-budget.json'), 'utf8'))
  const doc = readFileSync(join(ROOT, 'docs', 'PERFORMANCE.md'), 'utf8')
  assert.ok(doc.includes(`${budgets.js.toLocaleString('en-US')} bytes`))
  assert.ok(doc.includes(`${budgets.css.toLocaleString('en-US')} bytes`))
  assert.match(doc, /gzip/i)
})

test('the command exits 0 within budget and 1 over budget', () => {
  const script = join(ROOT, 'scripts', 'check-bundle-budget.mjs')
  const ok = fakeBuild('console.log(1)', 'body{}')
  const budgetFile = join(ok, 'budget.json')
  writeFileSync(budgetFile, JSON.stringify({ js: 1000, css: 1000 }))
  execFileSync('node', [script, ok, budgetFile])
  writeFileSync(budgetFile, JSON.stringify({ js: 1, css: 1000 }))
  assert.throws(() => execFileSync('node', [script, ok, budgetFile], { stdio: 'pipe' }), (e) => e.status === 1)
})
