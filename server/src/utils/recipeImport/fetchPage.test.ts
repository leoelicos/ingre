import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import {
  fetchPage,
  httpGet,
  ImportError,
  MAX_PAGE_BYTES,
  type PageResponse
} from './fetchPage'

const page = (over: Partial<PageResponse> = {}): PageResponse => ({
  status: 200,
  location: null,
  contentType: 'text/html; charset=utf-8',
  body: '<html></html>',
  ...over
})

const publicDns = async () => ['93.184.216.34']

describe('fetchPage (A.4: the guarded fetch)', () => {
  it('resolves the host, fetches the checked address and returns the html', async () => {
    const seen: string[] = []
    const html = await fetchPage('https://example.com/r', {
      resolve: publicDns,
      get: async (url, address) => {
        seen.push(`${url.href} ${address}`)
        return page({ body: '<p>hi</p>' })
      }
    })
    expect(html).toBe('<p>hi</p>')
    expect(seen).toEqual(['https://example.com/r 93.184.216.34'])
  })

  it('refuses a host that resolves to any internal address', async () => {
    const get = jest.fn()
    await expect(
      fetchPage('https://evil.example/', {
        resolve: async () => ['93.184.216.34', '10.0.0.5'],
        get
      })
    ).rejects.toThrow('That address is not a public website.')
    expect(get).not.toHaveBeenCalled()
  })

  it('refuses a host that does not resolve', async () => {
    await expect(
      fetchPage('https://nowhere.example/', {
        resolve: async () => [],
        get: jest.fn()
      })
    ).rejects.toThrow('That website could not be found.')
    await expect(
      fetchPage('https://nowhere.example/', {
        resolve: async () => {
          throw new Error('ENOTFOUND')
        },
        get: jest.fn()
      })
    ).rejects.toThrow('That website could not be found.')
  })

  it('does not look an IP address up, and refuses an internal one', async () => {
    const resolve = jest.fn()
    await expect(
      fetchPage('http://192.168.0.1/', { resolve, get: jest.fn() })
    ).rejects.toThrow('not a public website')
    expect(resolve).not.toHaveBeenCalled()
    const get = jest.fn(async () => page())
    await fetchPage('http://93.184.216.34/', { resolve, get })
    expect(get).toHaveBeenCalledWith(expect.any(URL), '93.184.216.34')
  })

  it('follows redirects and checks every hop', async () => {
    const hops: string[] = []
    const html = await fetchPage('https://example.com/a', {
      resolve: publicDns,
      get: async (url) => {
        hops.push(url.pathname)
        return url.pathname === '/a'
          ? page({ status: 301, location: '/b', body: '' })
          : page({ body: 'done' })
      }
    })
    expect(html).toBe('done')
    expect(hops).toEqual(['/a', '/b'])

    await expect(
      fetchPage('https://example.com/a', {
        resolve: publicDns,
        get: async () =>
          page({ status: 302, location: 'http://127.0.0.1/admin', body: '' })
      })
    ).rejects.toThrow('not a public website')
  })

  it('stops after three redirects', async () => {
    await expect(
      fetchPage('https://example.com/a', {
        resolve: publicDns,
        get: async () => page({ status: 302, location: '/again', body: '' })
      })
    ).rejects.toThrow('The page redirected too many times.')
  })

  it('refuses a redirect with no destination', async () => {
    await expect(
      fetchPage('https://example.com/a', {
        resolve: publicDns,
        get: async () => page({ status: 302, location: null, body: '' })
      })
    ).rejects.toThrow('The page redirected too many times.')
  })

  it.each([
    [404, 'The site said the page was not found (404).'],
    [403, 'The site did not allow the page to be read (403).'],
    [500, 'The site had a problem (500). Try again later.']
  ])('explains a %i answer', async (status, message) => {
    await expect(
      fetchPage('https://example.com/', {
        resolve: publicDns,
        get: async () => page({ status, body: '' })
      })
    ).rejects.toThrow(message)
  })

  it('only reads html', async () => {
    await expect(
      fetchPage('https://example.com/', {
        resolve: publicDns,
        get: async () => page({ contentType: 'application/pdf' })
      })
    ).rejects.toThrow('That address is not a web page.')
    await expect(
      fetchPage('https://example.com/', {
        resolve: publicDns,
        get: async () => page({ contentType: null })
      })
    ).rejects.toThrow('That address is not a web page.')
  })

  it('applies the url rules before any lookup', async () => {
    const resolve = jest.fn()
    await expect(
      fetchPage('ftp://example.com/', { resolve, get: jest.fn() })
    ).rejects.toThrow('Only http and https')
    expect(resolve).not.toHaveBeenCalled()
  })

  it('has user-safe errors', () => {
    expect(new ImportError('x')).toMatchObject({
      name: 'ImportError',
      message: 'x'
    })
  })
})

describe('httpGet (the transport, against a local server)', () => {
  let server: Server
  let port = 0
  let handler: Parameters<typeof createServer>[1] = () => undefined
  beforeAll(async () => {
    server = createServer((req, res) => handler?.(req, res))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    port = (server.address() as AddressInfo).port
  })
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())))
  const url = () => new URL(`http://example.test:${port}/page`)

  it('connects to the address it is given, whatever the host says', async () => {
    let host: string | undefined
    handler = (req, res) => {
      host = req.headers.host
      res.setHeader('content-type', 'text/html')
      res.end('<p>ok</p>')
    }
    const response = await httpGet(url(), '127.0.0.1')
    expect(response).toEqual({
      status: 200,
      location: null,
      contentType: 'text/html',
      body: '<p>ok</p>'
    })
    expect(host).toBe(`example.test:${port}`)
  })

  it('does not follow a redirect, it reports it', async () => {
    handler = (_req, res) => {
      res.statusCode = 302
      res.setHeader('location', '/elsewhere')
      res.end()
    }
    expect(await httpGet(url(), '127.0.0.1')).toMatchObject({
      status: 302,
      location: '/elsewhere'
    })
  })

  it('stops reading a page that is too big', async () => {
    handler = (_req, res) => {
      res.setHeader('content-type', 'text/html')
      res.write('x'.repeat(MAX_PAGE_BYTES + 10))
      res.end()
    }
    await expect(httpGet(url(), '127.0.0.1')).rejects.toThrow(
      'That page is too big to import.'
    )
  })

  it('gives up on a page that never answers', async () => {
    handler = () => undefined
    await expect(httpGet(url(), '127.0.0.1', 100)).rejects.toThrow(
      'The site took too long to answer.'
    )
  })

  it('rejects a malformed redirect location header cleanly', async () => {
    await expect(
      fetchPage('https://recipes.example.com/start', {
        resolve: async () => ['93.184.216.34'],
        get: async () => ({
          status: 302,
          location: 'http://[::1',
          contentType: null,
          body: ''
        })
      })
    ).rejects.toThrow('The site redirected to an invalid address.')
  })

  it('reports a connection that fails', async () => {
    await expect(
      httpGet(new URL('http://example.test:1/'), '127.0.0.1')
    ).rejects.toThrow('Could not connect to that website.')
  })
})
