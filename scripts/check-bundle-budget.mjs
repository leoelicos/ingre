#!/usr/bin/env node
/**
 * D.16: checks the web build against the documented performance budgets
 * (scripts/bundle-budget.json, listed in docs/PERFORMANCE.md). It measures the gzip size of the
 * entry JavaScript and CSS that the built index.html loads, and exits 1 when either is over budget.
 * Usage: node scripts/check-bundle-budget.mjs [buildDir] [budgetFile]
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The entry JavaScript and CSS referenced by the built index.html, relative to the build. */
export const entryAssets = (buildDir) => {
  const html = readFileSync(join(buildDir, 'index.html'), 'utf8')
  const js = html.match(/<script[^>]+src="\/?([^"]+\.js)"/)?.[1]
  const css = html.match(/<link[^>]+href="\/?([^"]+\.css)"/)?.[1]
  if (!js || !css) throw new Error('index.html does not load an entry script and stylesheet')
  return { js, css }
}

const gzipSize = (path) => gzipSync(readFileSync(path), { level: 9 }).length

/** Gzip sizes of the entry files, and which of them are over budget. */
export const checkBudget = (buildDir, budgets) => {
  const entry = entryAssets(buildDir)
  const sizes = {
    js: gzipSize(join(buildDir, entry.js)),
    css: gzipSize(join(buildDir, entry.css)),
  }
  const over = ['js', 'css'].filter((kind) => sizes[kind] > budgets[kind])
  return { ok: over.length === 0, sizes, over, entry }
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  const buildDir = process.argv[2] ?? join(ROOT, 'client', 'build')
  const budgetFile = process.argv[3] ?? join(ROOT, 'scripts', 'bundle-budget.json')
  const budgets = JSON.parse(readFileSync(budgetFile, 'utf8'))
  const result = checkBudget(buildDir, budgets)
  for (const kind of ['js', 'css']) {
    const state = result.over.includes(kind) ? 'OVER BUDGET' : 'ok'
    console.log(
      `${kind}: ${result.entry[kind]} ${result.sizes[kind]} bytes gzip, budget ${budgets[kind]} (${state})`
    )
  }
  process.exit(result.ok ? 0 : 1)
}
