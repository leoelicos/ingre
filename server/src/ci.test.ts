import { readFileSync } from 'node:fs'
import path from 'node:path'

/* B.19: CI also fails on server lint, server type and server format failures. */

const ci = readFileSync(
  path.resolve(__dirname, '../../.github/workflows/ci.yml'),
  'utf8'
)

describe('B.19 CI workflow', () => {
  it('runs on pull requests to main', () => {
    expect(ci).toMatch(/pull_request:\s*\n\s*branches: \[main\]/)
  })

  it('lints the server with no warnings allowed', () => {
    expect(ci).toContain('npm run lint -- --max-warnings 0')
    expect(ci).toMatch(/Server lint[\s\S]*?working-directory: server/)
  })

  it('typechecks the server', () => {
    expect(ci).toMatch(
      /Server typecheck[\s\S]*?npx tsc --noEmit[\s\S]*?working-directory: server/
    )
  })

  it('checks server formatting', () => {
    expect(ci).toMatch(/Server prettier check[\s\S]*?npx prettier --check src/)
  })

  it('still runs the client checks, both test suites and the build', () => {
    for (const step of [
      'Client lint',
      'Client prettier check',
      'Client unit tests with coverage',
      'Client production build',
      'Server unit tests',
      'npm test (unit + e2e)'
    ])
      expect(ci).toContain(step)
  })
})
