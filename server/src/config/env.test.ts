import { readFileSync } from 'node:fs'
import path from 'node:path'
import { SERVER_ENV_VARS, assertConfig, configProblems } from '../config/env'

/* B.17: one list of the server's environment variables, checked at startup. */

const example = readFileSync(
  path.resolve(__dirname, '../../.env.EXAMPLE'),
  'utf8'
)
const documented = new Set(
  [...example.matchAll(/^([A-Z_]+)=/gm)].map((match) => match[1])
)

describe('B.17 config loader', () => {
  it('requires DATABASE_URL to be a postgres:// URL', () => {
    expect(configProblems({})).toEqual([
      'DATABASE_URL must be set to a postgres:// URL'
    ])
    expect(configProblems({ DATABASE_URL: 'mysql://x' })).toHaveLength(1)
    expect(
      configProblems({ DATABASE_URL: 'postgresql://localhost/ingre' })
    ).toEqual([])
  })

  it('refuses a PORT that is not a port number', () => {
    const env = { DATABASE_URL: 'postgres://localhost/ingre' }
    expect(configProblems({ ...env, PORT: 'abc' })).toEqual([
      'PORT must be a whole number from 1 to 65535'
    ])
    expect(configProblems({ ...env, PORT: '70000' })).toHaveLength(1)
    expect(configProblems({ ...env, PORT: '3001' })).toEqual([])
  })

  it('stops startup with every problem listed, and passes a good config', () => {
    expect(() => assertConfig({ PORT: 'x' })).toThrow(
      /DATABASE_URL must be set[\s\S]*PORT must be/
    )
    expect(() =>
      assertConfig({ DATABASE_URL: 'postgres://localhost/ingre' })
    ).not.toThrow()
  })

  it('documents every server variable it knows in server/.env.EXAMPLE', () => {
    const missing = SERVER_ENV_VARS.map(({ name }) => name).filter(
      (name) => !documented.has(name)
    )
    expect(missing).toEqual([])
  })

  it('documents the client variables the app reads in client/.env.example', () => {
    const client = readFileSync(
      path.resolve(__dirname, '../../../client/.env.example'),
      'utf8'
    )
    expect(client).toMatch(/^VITE_GRAPHQL_URL=/m)
  })
  it('reads process.env by default', () => {
    const saved = { ...process.env }
    process.env['DATABASE_URL'] = 'postgres://localhost/ingre'
    delete process.env['PORT']
    try {
      expect(configProblems()).toEqual([])
      expect(() => assertConfig()).not.toThrow()
    } finally {
      process.env = saved
    }
  })
})
