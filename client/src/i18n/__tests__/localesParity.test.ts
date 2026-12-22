/**
 * @jest-environment node
 */
/*
 * Locale parity and drift prevention. Every locale file in ../locales ships the same keys as
 * English (plural keys in the forms its own Intl.PluralRules selects), the same {{placeholders}}
 * for every key, and no empty message; and every key the app asks for by name exists in English.
 * A new locale file is checked as soon as it is added to the folder.
 */
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

const I18N = join(__dirname, '..')
const LOCALES_DIR = join(I18N, 'locales')
const SRC = join(I18N, '..')
const FALLBACK = 'en'

type Json = { readonly [key: string]: unknown }

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const readJson = (file: string): Json => {
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
  return isRecord(parsed) ? parsed : {}
}

/** Locale code -> messages, for every <code>.json in the locales folder. */
const locales: ReadonlyMap<string, Json> = new Map(
  readdirSync(LOCALES_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => [
      name.replace(/\.json$/, ''),
      readJson(join(LOCALES_DIR, name))
    ])
)

const english: Json = locales.get(FALLBACK) ?? {}

/** Every leaf of a nested message object, as [dotted key, value]. */
const leaves = (messages: Json, prefix = ''): [string, unknown][] =>
  Object.entries(messages).flatMap(([key, value]): [string, unknown][] =>
    isRecord(value)
      ? leaves(value, prefix + key + '.')
      : [[prefix + key, value]]
  )

const PLURAL = /_(zero|one|two|few|many|other)$/

/** A plural key without its form suffix; any other key unchanged. */
const baseKey = (key: string): string => key.replace(PLURAL, '')

/** The plural forms a locale's rules can pick, e.g. ['one', 'other'] or ['other']. */
const pluralForms = (lng: string): readonly string[] =>
  new Intl.PluralRules(lng).resolvedOptions().pluralCategories

/**
 * The keys a locale must ship: every English key, with each plural key in exactly the forms
 * that locale's plural rules select (Japanese has only "other", so no "_one").
 */
const expectedKeys = (lng: string): string[] =>
  [
    ...new Set(
      leaves(english).flatMap(([key]) =>
        PLURAL.test(key)
          ? pluralForms(lng).map((form) => baseKey(key) + '_' + form)
          : [key]
      )
    )
  ].sort()

/** The English message a locale's key translates: the same key, or its plural sibling. */
const englishMessage = (key: string): string => {
  const all = new Map(leaves(english))
  const value =
    all.get(key) ??
    all.get(baseKey(key) + '_other') ??
    all.get(baseKey(key) + '_one')
  return typeof value === 'string' ? value : ''
}

/** The {{placeholder}} names in a message, sorted and unique. */
const placeholders = (message: string): string[] =>
  [
    ...new Set(
      [...message.matchAll(/\{\{\s*([^}\s,]+)[^}]*\}\}/g)].map(
        ([, name = '']) => name
      )
    )
  ].sort()

/**
 * Messages a locale deliberately writes without the English placeholders: Japanese counts
 * with one counter word (個) instead of the catalogue's English count-unit words.
 */
const PLACEHOLDER_EXCEPTIONS: ReadonlySet<string> = new Set([
  'ja:countUnit_other'
])

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory())
      return name === '__tests__' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$|\.d\.ts$/.test(name)
      ? [path]
      : []
  })

/** The text between the "(" at open and its matching ")", ignoring brackets in strings. */
const argumentsOf = (text: string, open: number): string => {
  let depth = 0
  let quote = ''
  for (let i = open; i < text.length; i++) {
    const ch = text.charAt(i)
    if (quote !== '') {
      if (ch === '\\') i++
      else if (ch === quote) quote = ''
    } else if (ch === "'" || ch === '"' || ch === String.fromCharCode(96))
      quote = ch
    else if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') {
      depth--
      if (depth === 0) return text.slice(open + 1, i)
    }
  }
  return text.slice(open + 1)
}

/**
 * String literals in a call's arguments that are not a property name ({ count: 'x' }) and not
 * compared against (mode === 'pantry').
 */
const literalsIn = (args: string): string[] =>
  [...args.matchAll(/(['"])([^'"\n]*)\1\s*(:)?/g)]
    .filter(
      (m) => m[3] === undefined && !/[=!]==?\s*$/.test(args.slice(0, m.index))
    )
    .map(([, , literal = '']) => literal)

const KEY_SHAPE = /^[A-Za-z][\w-]*(\.[\w-]+)*$/

/**
 * Keys the app asks for by name: the literal key of t('…'), translate('…'),
 * translateOr('…'), and literal keys picked by a ternary or ?? inside such a call
 * (across lines too), plus <RichText k="…">.
 */
const referencedKeys = (): { file: string; key: string }[] =>
  sourceFiles(SRC).flatMap((file) => {
    const text = readFileSync(file, 'utf8')
    const calls = [
      ...text.matchAll(/\b(?:translate|translateOr|t)\(/g)
    ].flatMap((m) =>
      literalsIn(argumentsOf(text, m.index + m[0].length - 1))
        .filter((literal) => KEY_SHAPE.test(literal))
        .map((key) => ({ file, key }))
    )
    const rich = [
      ...text.matchAll(/<RichText\b[^>]*?\bk=(['"])([^'"]+)\1/g)
    ].map((m) => ({ file, key: m[2] ?? '' }))
    return [...calls, ...rich]
  })

/** Whether English has key, or a plural form of it. */
const englishHas = (key: string): boolean => {
  const keys = new Set(leaves(english).map(([k]) => k))
  return (
    keys.has(key) || [...keys].some((k) => PLURAL.test(k) && baseKey(k) === key)
  )
}

const others = [...locales.keys()].filter((lng) => lng !== FALLBACK)

describe('locale files', () => {
  it('ships English and at least one more locale', () => {
    expect(locales.has(FALLBACK)).toBe(true)
    expect(others.length).toBeGreaterThan(0)
  })

  it.each([...locales.keys()])(
    '%s: every leaf is a non-empty string',
    (lng) => {
      const all = leaves(locales.get(lng) ?? {})
      expect(all.length).toBeGreaterThan(350)
      expect(
        all
          .filter(([, v]) => typeof v !== 'string' || v.trim() === '')
          .map(([k]) => k)
      ).toEqual([])
    }
  )
})

describe('key parity with English', () => {
  it.each(others)(
    '%s has exactly the English keys, none missing or extra',
    (lng) => {
      const keys = leaves(locales.get(lng) ?? {})
        .map(([k]) => k)
        .sort()
      const wanted = expectedKeys(lng)
      expect(wanted.filter((k) => !keys.includes(k))).toEqual([])
      expect(keys.filter((k) => !wanted.includes(k))).toEqual([])
    }
  )

  it.each(others)(
    '%s keeps the English {{placeholders}} for every key',
    (lng) => {
      const mismatched = leaves(locales.get(lng) ?? {})
        .filter(([k]) => !PLACEHOLDER_EXCEPTIONS.has(lng + ':' + k))
        .filter(
          ([k, v]) =>
            placeholders(String(v)).join() !==
            placeholders(englishMessage(k)).join()
        )
        .map(([k]) => k)
      expect(mismatched).toEqual([])
    }
  )

  it('every placeholder exception is still a real, differing message', () => {
    ;[...PLACEHOLDER_EXCEPTIONS].forEach((entry) => {
      const [lng = '', key = ''] = entry.split(':')
      const value = new Map(leaves(locales.get(lng) ?? {})).get(key)
      expect(typeof value).toBe('string')
      expect(placeholders(String(value)).join()).not.toBe(
        placeholders(englishMessage(key)).join()
      )
    })
  })
})

describe('keys the app asks for', () => {
  const used = referencedKeys()

  it('finds the static keys, including multiline and ternary calls', () => {
    expect(used.length).toBeGreaterThan(300)
    expect(used.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        'resilience.title',
        'auth.noAccount',
        'usedIn.extraOnly',
        'audit.descending'
      ])
    )
  })

  it('every static key resolves to a real key in en.json', () => {
    expect(
      used
        .filter(({ key }) => !englishHas(key))
        .map(({ file, key }) => key + ' in ' + file.slice(SRC.length + 1))
    ).toEqual([])
  })
})
