/*
 * A.4: fetches one recipe page for the importer. Free and open source only: Node's own http(s).
 * Safety (the server must not be a way into internal services):
 *  - every address the host resolves to must be public, and the connection is made to that
 *    checked address (no second lookup an attacker could change);
 *  - redirects are followed by hand, up to three, each checked the same way;
 *  - only html, at most 2 MB, within 10 seconds.
 */
import { lookup } from 'node:dns/promises'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP, type LookupFunction } from 'node:net'
import { isPublicAddress, NOT_PUBLIC, parseImportUrl } from './url'

/** A problem with a page, in words the user can read. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImportError'
  }
}

export const MAX_PAGE_BYTES = 2 * 1024 * 1024
const TIMEOUT_MS = 10_000
const MAX_REDIRECTS = 3

export interface PageResponse {
  readonly status: number
  readonly location: string | null
  readonly contentType: string | null
  readonly body: string
}

/** One GET to a checked address. Does not follow redirects. */
export const httpGet = (
  url: URL,
  address: string,
  timeoutMs: number = TIMEOUT_MS
): Promise<PageResponse> =>
  new Promise((resolve, reject) => {
    const pinned: LookupFunction = (_host, options, callback) =>
      options.all
        ? callback(null, [{ address, family: isIP(address) }])
        : callback(null, address, isIP(address))
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest
    const chunks: Buffer[] = []
    let size = 0
    let settled = false
    const finish = (settle: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      settle()
    }
    const req = send(
      {
        host: url.hostname.replace(/^\[|\]$/g, ''),
        port: url.port === '' ? undefined : Number(url.port),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        lookup: pinned,
        headers: {
          'user-agent': 'ingre-recipe-import (+https://ingre.vercel.app)',
          accept: 'text/html,application/xhtml+xml',
          'accept-encoding': 'identity'
        }
      },
      (res) => {
        res.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > MAX_PAGE_BYTES) {
            req.destroy()
            finish(() =>
              reject(new ImportError('That page is too big to import.'))
            )
            return
          }
          chunks.push(chunk)
        })
        res.on('end', () =>
          finish(() =>
            resolve({
              status: res.statusCode ?? 0,
              location: res.headers.location ?? null,
              contentType: res.headers['content-type'] ?? null,
              body: Buffer.concat(chunks).toString('utf8')
            })
          )
        )
        res.on('error', () =>
          finish(() =>
            reject(new ImportError('The connection dropped. Try again later.'))
          )
        )
      }
    )
    const timer = setTimeout(() => {
      req.destroy()
      finish(() => reject(new ImportError('The site took too long to answer.')))
    }, timeoutMs)
    req.on('error', () =>
      finish(() =>
        reject(new ImportError('Could not connect to that website.'))
      )
    )
    req.end()
  })

export interface FetchDeps {
  readonly resolve: (host: string) => Promise<string[]>
  readonly get: (url: URL, address: string) => Promise<PageResponse>
}

const defaultDeps: FetchDeps = {
  resolve: async (host) =>
    (await lookup(host, { all: true })).map(({ address }) => address),
  get: (url, address) => httpGet(url, address)
}

/** The checked address to connect to for this page. */
const checkedAddress = async (
  url: URL,
  resolve: FetchDeps['resolve']
): Promise<string> => {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) !== 0) return host
  const addresses = await resolve(host).catch(() => [])
  const [first] = addresses
  if (first === undefined)
    throw new ImportError('That website could not be found.')
  if (!addresses.every(isPublicAddress)) throw new ImportError(NOT_PUBLIC)
  return first
}

const statusMessage = (status: number): string =>
  status === 404
    ? 'The site said the page was not found (404).'
    : status === 401 || status === 403
      ? `The site did not allow the page to be read (${status}).`
      : status >= 500
        ? `The site had a problem (${status}). Try again later.`
        : `The site would not give the page (${status}).`

const HTML = /^(text\/html|application\/xhtml\+xml)/i

/** The html of a public web page; throws an ImportError (or the address error) saying why not. */
export const fetchPage = async (
  address: string,
  deps: FetchDeps = defaultDeps
): Promise<string> => {
  let url = parseImportUrl(address)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await deps.get(
      url,
      await checkedAddress(url, deps.resolve)
    )
    if (response.status >= 300 && response.status < 400) {
      if (response.location === null) break
      let nextHref: string
      try {
        nextHref = new URL(response.location, url).href
      } catch {
        throw new ImportError('The site redirected to an invalid address.')
      }
      url = parseImportUrl(nextHref)
      continue
    }
    if (response.status < 200 || response.status >= 300)
      throw new ImportError(statusMessage(response.status))
    if (response.contentType === null || !HTML.test(response.contentType))
      throw new ImportError('That address is not a web page.')
    return response.body
  }
  throw new ImportError('The page redirected too many times.')
}
