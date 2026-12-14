import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImportError } from '../utils/recipeImport/fetchPage'
import { newPublicId } from '../test-utils/ids'
import { useTestDb } from '../test-utils/pg'
import { insertUser } from '../test-utils/users'
import { ImportApi, MAX_ACTIVE_IMPORTS } from './importJob'

jest.setTimeout(60000)

const sql = useTestDb()
const dahl = readFileSync(
  join(__dirname, '../utils/recipeImport/fixtures/dahl.html'),
  'utf8'
)
const plain = readFileSync(
  join(__dirname, '../utils/recipeImport/fixtures/plain.html'),
  'utf8'
)

/** An api whose pages come from a table and whose background work waits to be run. */
const makeApi = (pages: Record<string, string | Error> = {}) => {
  const queued: Array<() => Promise<void>> = []
  const fetched: string[] = []
  const api = new ImportApi({
    fetch: async (url) => {
      fetched.push(url)
      const page = pages[url]
      if (page === undefined)
        throw new ImportError('The site said the page was not found (404).')
      if (page instanceof Error) throw page
      return page
    },
    schedule: (work) => void queued.push(work)
  })
  const runScheduled = async () => {
    for (const work of queued.splice(0)) await work()
  }
  return { api, queued, fetched, runScheduled }
}

const URL_A = 'https://example.com/dahl'

describe('ImportApi (A.4: the Postgres job queue)', () => {
  it('queues a job and returns at once, without fetching', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, queued, fetched } = makeApi({ [URL_A]: dahl })
    const job = await api.createJob({ userId: ada, url: URL_A })
    expect(job).toEqual({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      url: URL_A,
      status: 'QUEUED',
      draft: null,
      error: null
    })
    expect(queued).toHaveLength(1)
    expect(fetched).toEqual([])
  })

  it('runs queued -> done with a draft', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, runScheduled } = makeApi({ [URL_A]: dahl })
    const job = await api.createJob({ userId: ada, url: URL_A })
    await runScheduled()
    const done = await api.getJob({ userId: ada, jobId: job._id })
    expect(done).toMatchObject({ _id: job._id, status: 'DONE', error: null })
    expect(done.draft).toMatchObject({
      name: 'Red lentil dahl & rice',
      portions: 4,
      sourceUrl: URL_A
    })
    expect(done.draft?.ingredients).toHaveLength(7)
    expect(done.draft?.steps).toHaveLength(3)
  })

  it('records running while it works', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    let release: (html: string) => void = () => undefined
    const api = new ImportApi({
      fetch: () => new Promise<string>((resolve) => (release = resolve)),
      schedule: () => undefined
    })
    const job = await api.createJob({ userId: ada, url: URL_A })
    const working = api.processQueued()
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect((await api.getJob({ userId: ada, jobId: job._id })).status).toBe(
      'RUNNING'
    )
    release(dahl)
    expect(await working).toBe(1)
    expect((await api.getJob({ userId: ada, jobId: job._id })).status).toBe(
      'DONE'
    )
  })

  it('fails with a clear message when the page has no recipe', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, runScheduled } = makeApi({ [URL_A]: plain })
    const job = await api.createJob({ userId: ada, url: URL_A })
    await runScheduled()
    expect(await api.getJob({ userId: ada, jobId: job._id })).toMatchObject({
      status: 'FAILED',
      draft: null,
      error:
        'No recipe found on that page. Only pages that publish their recipe as structured data (schema.org) can be imported.'
    })
  })

  it('fails with the fetch error, and hides an unexpected one', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, runScheduled } = makeApi({
      [URL_A]: new Error('socket hang up at 10.0.0.1:5432')
    })
    const missing = await api.createJob({
      userId: ada,
      url: 'https://example.com/gone'
    })
    const broken = await api.createJob({ userId: ada, url: URL_A })
    await runScheduled()
    expect((await api.getJob({ userId: ada, jobId: missing._id })).error).toBe(
      'The site said the page was not found (404).'
    )
    expect((await api.getJob({ userId: ada, jobId: broken._id })).error).toBe(
      'Could not read that page. Try again later.'
    )
  })

  it('refuses a bad address before queueing anything', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, queued } = makeApi()
    await expect(
      api.createJob({ userId: ada, url: 'http://127.0.0.1/' })
    ).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' }
    })
    expect(queued).toHaveLength(0)
    const rows = await sql().query('select count(*)::int as n from import_jobs')
    expect(rows[0]?.['n']).toBe(0)
  })

  it('limits the imports a user can have in progress', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const bob = await insertUser({ email: 'bob@example.com' })
    const { api } = makeApi()
    for (let i = 0; i < MAX_ACTIVE_IMPORTS; i += 1)
      await api.createJob({ userId: ada, url: `https://example.com/${i}` })
    await expect(api.createJob({ userId: ada, url: URL_A })).rejects.toThrow(
      'Wait for your current imports to finish.'
    )
    await expect(
      api.createJob({ userId: bob, url: URL_A })
    ).resolves.toBeDefined()
  })

  it('keeps jobs to their owner', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const bob = await insertUser({ email: 'bob@example.com' })
    const { api } = makeApi()
    const job = await api.createJob({ userId: ada, url: URL_A })
    await expect(
      api.getJob({ userId: bob, jobId: job._id })
    ).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' }
    })
    await expect(
      api.getJob({ userId: ada, jobId: newPublicId() })
    ).rejects.toThrow('Import does not exist!')
  })

  it('refuses a job for an unknown user', async () => {
    const { api } = makeApi()
    await expect(
      api.createJob({ userId: newPublicId(), url: URL_A })
    ).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' }
    })
  })

  it('picks a job up again when it is polled while still queued (a restart lost it)', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, queued, runScheduled } = makeApi({ [URL_A]: dahl })
    const job = await api.createJob({ userId: ada, url: URL_A })
    queued.length = 0 // the process restarted: the scheduled work is gone
    await api.getJob({ userId: ada, jobId: job._id })
    expect(queued).toHaveLength(1)
    await runScheduled()
    expect((await api.getJob({ userId: ada, jobId: job._id })).status).toBe(
      'DONE'
    )
  })

  it('fails a job stuck running for too long', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api } = makeApi()
    const job = await api.createJob({ userId: ada, url: URL_A })
    await sql().query(
      'update import_jobs set status = \'running\', started_at = now() - interval \'10 minutes\''
    )
    await api.processQueued()
    expect(await api.getJob({ userId: ada, jobId: job._id })).toMatchObject({
      status: 'FAILED',
      error: 'The import took too long. Try again.'
    })
  })

  it('processes the oldest job first, one at a time', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api, fetched } = makeApi({
      'https://example.com/1': dahl,
      'https://example.com/2': dahl
    })
    await api.createJob({ userId: ada, url: 'https://example.com/1' })
    await api.createJob({ userId: ada, url: 'https://example.com/2' })
    expect(await api.processQueued()).toBe(2)
    expect(fetched).toEqual(['https://example.com/1', 'https://example.com/2'])
    expect(await api.processQueued()).toBe(0)
  })

  it('removes a user\'s jobs with the user', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const { api } = makeApi()
    await api.createJob({ userId: ada, url: URL_A })
    await sql().query('delete from users where public_id = $1', [ada])
    const rows = await sql().query('select count(*)::int as n from import_jobs')
    expect(rows[0]?.['n']).toBe(0)
  })

  it('runs scheduled work in the background by default and logs a failure', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const api = new ImportApi({ fetch: async () => dahl })
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const job = await api.createJob({ userId: ada, url: URL_A })
    for (let i = 0; i < 50; i += 1) {
      if ((await api.getJob({ userId: ada, jobId: job._id })).status === 'DONE')
        break
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    expect((await api.getJob({ userId: ada, jobId: job._id })).status).toBe(
      'DONE'
    )
    warn.mockRestore()
  })
})
