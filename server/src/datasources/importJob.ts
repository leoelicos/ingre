/*
 * A.4 (and B.3): recipe-import jobs on a Postgres queue (`import_jobs`), no Redis. A job is
 * queued at once; a worker in this process (scheduled after the request, so it never blocks
 * it) takes the oldest queued job, fetches the page and stores a draft or a plain-language
 * failure. Jobs are reached only through their owner's public id. `_id` is the job's public id.
 */
import { z } from 'zod'
import { InvalidInputError, NotFoundError } from '../errors'
import { extractRecipe } from '../utils/recipeImport/extract'
import { fetchPage, ImportError } from '../utils/recipeImport/fetchPage'
import { parseImportUrl } from '../utils/recipeImport/url'
import { SqlStore } from './sqlStore'
import type { SqlClient } from '../postgres/sql'

/** Imports one user may have waiting or running at once. */
export const MAX_ACTIVE_IMPORTS = 3
const STALE_AFTER = '2 minutes'

export const NO_RECIPE =
  'No recipe found on that page. Only pages that publish their recipe as structured data (schema.org) can be imported.'
const STALE = 'The import took too long. Try again.'
const UNEXPECTED = 'Could not read that page. Try again later.'

const draftSchema = z.object({
  name: z.string(),
  portions: z.number(),
  sourceUrl: z.string(),
  ingredients: z.array(
    z.object({ name: z.string(), quantity: z.number(), measure: z.string() })
  ),
  steps: z.array(z.string())
})
export type ImportDraft = z.infer<typeof draftSchema>

export type ImportStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED'

export interface ImportJob {
  readonly _id: string
  readonly url: string
  readonly status: ImportStatus
  readonly draft: ImportDraft | null
  readonly error: string | null
}

const row = z.object({
  _id: z.string(),
  url: z.string(),
  status: z.enum(['queued', 'running', 'done', 'failed']),
  draft: z.unknown(),
  error: z.string().nullable()
})

const toJob = (value: unknown): ImportJob => {
  const { _id, url, status, draft, error } = row.parse(value)
  return {
    _id,
    url,
    status:
      status === 'queued'
        ? 'QUEUED'
        : status === 'running'
          ? 'RUNNING'
          : status === 'done'
            ? 'DONE'
            : 'FAILED',
    draft:
      draft === null || draft === undefined ? null : draftSchema.parse(draft),
    error
  }
}

const COLUMNS = 'j.public_id as "_id", j.url, j.status, j.draft, j.error'

export interface ImportDeps {
  /** The html of a page; the guarded fetch unless a test gives its own. */
  readonly fetch?: (url: string) => Promise<string>
  /** Runs background work after the request; setImmediate unless a test gives its own. */
  readonly schedule?: (work: () => Promise<void>) => void
}

const inBackground = (work: () => Promise<void>): void => {
  setImmediate(() => {
    work().catch((error: unknown) =>
      console.warn('Recipe import worker failed', error)
    )
  })
}

const messageOf = (error: unknown): string =>
  error instanceof ImportError || error instanceof InvalidInputError
    ? error.message
    : UNEXPECTED

export class ImportApi extends SqlStore {
  private readonly getPage: (url: string) => Promise<string>
  private readonly schedule: (work: () => Promise<void>) => void

  constructor(deps: ImportDeps = {}, client: SqlClient | null = null) {
    super(client)
    this.getPage = deps.fetch ?? ((url) => fetchPage(url))
    this.schedule = deps.schedule ?? inBackground
  }

  private readonly kick = () =>
    this.schedule(async () => {
      await this.processQueued()
    })

  /** Queues a job and returns at once; the worker is scheduled, never awaited. */
  public createJob = async ({
    userId,
    url
  }: {
    userId: string
    url: string
  }): Promise<ImportJob> => {
    const address = parseImportUrl(url).href
    await this.expireStale()
    const [active] = await this.sql.query(
      `select count(*)::int as n from import_jobs j join users u on u.id = j.user_id
       where u.public_id = $1 and j.status in ('queued', 'running')`,
      [userId]
    )
    if (z.object({ n: z.number() }).parse(active).n >= MAX_ACTIVE_IMPORTS)
      throw new InvalidInputError('Wait for your current imports to finish.')
    const [created] = await this.sql.query(
      `with inserted as (
         insert into import_jobs (user_id, url)
         select u.id, $2 from users u where u.public_id = $1
         returning *
       )
       select ${COLUMNS} from inserted j`,
      [userId, address]
    )
    if (created === undefined) throw new NotFoundError('Could not find user')
    this.kick()
    return toJob(created)
  }

  /** One of the user's jobs. A job still queued (a restart lost its worker) is scheduled again. */
  public getJob = async ({
    userId,
    jobId
  }: {
    userId: string
    jobId: string
  }): Promise<ImportJob> => {
    const [found] = await this.sql.query(
      `select ${COLUMNS} from import_jobs j join users u on u.id = j.user_id
       where j.public_id = $1 and u.public_id = $2`,
      [jobId, userId]
    )
    if (found === undefined) throw new NotFoundError('Import does not exist!')
    const job = toJob(found)
    if (job.status === 'QUEUED') this.kick()
    return job
  }

  /** Works through the queue, oldest first, one job at a time; returns how many it ran. */
  public processQueued = async (): Promise<number> => {
    await this.expireStale()
    let ran = 0
    for (;;) {
      const [claimed] = await this.sql.query(
        `update import_jobs set status = 'running', started_at = now()
         where id = (select id from import_jobs where status = 'queued'
                     order by id for update skip locked limit 1)
         returning id, url`
      )
      if (claimed === undefined) return ran
      const { id, url } = z
        .object({ id: z.coerce.number(), url: z.string() })
        .parse(claimed)
      await this.run(id, url)
      ran += 1
    }
  }

  private readonly run = async (id: number, url: string): Promise<void> => {
    try {
      const draft = extractRecipe(await this.getPage(url), url)
      if (draft === null) await this.finish(id, 'failed', null, NO_RECIPE)
      else await this.finish(id, 'done', draft, null)
    } catch (error) {
      await this.finish(id, 'failed', null, messageOf(error))
    }
  }

  private readonly finish = async (
    id: number,
    status: 'done' | 'failed',
    draft: ImportDraft | null,
    error: string | null
  ): Promise<void> => {
    await this.sql.query(
      `update import_jobs set status = $2, draft = $3::jsonb, error = $4, finished_at = now()
       where id = $1`,
      [id, status, draft === null ? null : JSON.stringify(draft), error]
    )
  }

  /** A job that has been running too long (its process died) fails, so it does not block its owner. */
  private readonly expireStale = async (): Promise<void> => {
    await this.sql.query(
      `update import_jobs set status = 'failed', error = $1, finished_at = now()
       where status = 'running' and started_at < now() - interval '${STALE_AFTER}'`,
      [STALE]
    )
  }
}
