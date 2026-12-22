/*
 * A.4: the server fetches a page for the user, so the address is checked first. Only plain
 * public websites pass: never an internal address, a local name, a login in the address or an
 * unusual port. The resolved addresses are checked again before any connection (fetchPage.ts).
 */
import { isIP, isIPv4, isIPv6 } from 'node:net'
import { InvalidInputError } from '../../errors'

const MAX_URL_LENGTH = 2000

/** The four octets of an IPv4 address, or null. */
const octets = (address: string): number[] | null =>
  isIPv4(address) ? address.split('.').map(Number) : null

const publicV4 = ([a = 0, b = 0, c = 0]: number[]): boolean =>
  !(
    a === 0 ||
    a === 10 ||
    a >= 224 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  )

/** The eight 16-bit groups of an IPv6 address, or null. */
const groupsOf = (address: string): number[] | null => {
  if (!isIPv6(address)) return null
  let text = address.toLowerCase().split('%')[0] ?? ''
  const tail = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text)
  if (tail !== null) {
    const [, a = 0, b = 0, c = 0, d = 0] = tail.map(Number)
    text = `${text.slice(0, tail.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const [head = '', rest] = text.split('::')
  const front = head === '' ? [] : head.split(':')
  const back = rest === undefined || rest === '' ? [] : rest.split(':')
  const fill = rest === undefined ? 0 : 8 - front.length - back.length
  return [...front, ...Array<string>(fill).fill('0'), ...back].map((group) =>
    parseInt(group, 16)
  )
}

const publicV6 = (groups: number[]): boolean => {
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] =
    groups
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff)
    return publicV4([g6 >> 8, g6 & 255, g7 >> 8, g7 & 255])
  // global unicast only (2000::/3), minus documentation, Teredo and 6to4 ranges
  return (
    g0 >= 0x2000 &&
    g0 <= 0x3fff &&
    !(g0 === 0x2001 && (g1 === 0x0db8 || g1 === 0)) &&
    g0 !== 0x2002
  )
}

/** True for an address on the public internet; false for anything internal, reserved or not an address. */
export const isPublicAddress = (address: string): boolean => {
  const v4 = octets(address)
  if (v4 !== null) return publicV4(v4)
  const v6 = groupsOf(address)
  return v6 !== null && publicV6(v6)
}

const NOT_PUBLIC = 'That address is not a public website.'
const LOCAL_NAME =
  /(^|\.)(localhost|local|internal|ip6-localhost|ip6-loopback|metadata\.goog)$/i

/** The page to import from what was typed: http(s) on a standard port, public by name or address. */
export const parseImportUrl = (text: string): URL => {
  const typed = text.trim()
  if (typed === '')
    throw new InvalidInputError('Enter the address of a recipe page.')
  if (typed.length > MAX_URL_LENGTH)
    throw new InvalidInputError('That address is too long.')
  let url: URL
  try {
    url = new URL(typed)
  } catch {
    throw new InvalidInputError(
      'That is not a web address. Start with https://'
    )
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new InvalidInputError(
      'Only http and https addresses can be imported.'
    )
  if (url.username !== '' || url.password !== '')
    throw new InvalidInputError(
      'Addresses with a user name or password cannot be imported.'
    )
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '')
  if (LOCAL_NAME.test(host) || (isIP(host) !== 0 && !isPublicAddress(host)))
    throw new InvalidInputError(NOT_PUBLIC)
  if (url.port !== '')
    throw new InvalidInputError('Only the standard web ports can be imported.')
  url.hash = ''
  return url
}

export { NOT_PUBLIC }
