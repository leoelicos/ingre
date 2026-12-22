import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

/* B.20: the backup script. Runs against BACKUP_TEST_DATABASE_URL when a local Postgres is available. */

const script = path.resolve(__dirname, '../scripts/backup.sh')
const url = process.env['BACKUP_TEST_DATABASE_URL']

describe('B.20 backup script', () => {
  it('is executable bash that uses pg_dump and never prints the URL', () => {
    const text = readFileSync(script, 'utf8')
    expect(text.startsWith('#!/usr/bin/env bash')).toBe(true)
    expect(text).toContain('pg_dump --format=custom')
    expect(text).not.toMatch(/echo .*\$DATABASE_URL/)
  })

  it('refuses to run without DATABASE_URL', () => {
    const env = { ...process.env }
    delete env['DATABASE_URL']
    const result = spawnSync('bash', [script], { env, encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('DATABASE_URL must be set')
  })

  const withDb = url ? it : it.skip
  withDb('backs up a migrated database, and the backup restores', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ingre-backup-'))
    const out = path.join(dir, 'backup.dump')
    const output = execFileSync('bash', [script, out], {
      env: { ...process.env, DATABASE_URL: url as string },
      encoding: 'utf8'
    })
    expect(output).toContain('Backup written to')
    expect(existsSync(out)).toBe(true)
    const listing = execFileSync('pg_restore', ['--list', out], {
      encoding: 'utf8'
    })
    expect(listing).toContain('TABLE DATA public recipes')
    const again = spawnSync('bash', [script, out], {
      env: { ...process.env, DATABASE_URL: url as string },
      encoding: 'utf8'
    })
    expect(again.status).toBe(1)
    expect(again.stderr).toContain('Refusing to overwrite')
  })
})
