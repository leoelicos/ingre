import { isPublicAddress, parseImportUrl } from './url'

describe('isPublicAddress (A.4: nothing the server fetches may be internal)', () => {
  it.each([
    '93.184.216.34',
    '8.8.8.8',
    '2606:2800:220:1:248:1893:25c8:1946',
    '::ffff:8.8.8.8'
  ])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true)
  })

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '198.18.0.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '2001:db8::1',
    '64:ff9b::7f00:1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    'not an address',
    '999.1.1.1'
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false)
  })
})

describe('parseImportUrl', () => {
  it('accepts an http or https page and drops the fragment', () => {
    expect(parseImportUrl('  https://example.com/r/dahl?x=1#top ').href).toBe(
      'https://example.com/r/dahl?x=1'
    )
    expect(parseImportUrl('http://example.com/').protocol).toBe('http:')
  })

  it.each([
    ['', 'Enter the address of a recipe page.'],
    ['dahl recipe', 'That is not a web address. Start with https://'],
    ['ftp://example.com/a', 'Only http and https addresses can be imported.'],
    ['file:///etc/passwd', 'Only http and https addresses can be imported.'],
    ['javascript:alert(1)', 'Only http and https addresses can be imported.'],
    [
      'https://user:pw@example.com/',
      'Addresses with a user name or password cannot be imported.'
    ],
    ['https://localhost/a', 'That address is not a public website.'],
    ['https://app.localhost/a', 'That address is not a public website.'],
    ['https://printer.local/a', 'That address is not a public website.'],
    ['https://db.internal/a', 'That address is not a public website.'],
    ['https://localhost./a', 'That address is not a public website.'],
    ['https://db.internal./a', 'That address is not a public website.'],
    ['https://metadata.goog/a', 'That address is not a public website.'],
    ['https://ip6-localhost/a', 'That address is not a public website.'],
    ['http://127.0.0.1/a', 'That address is not a public website.'],
    ['http://[::1]/a', 'That address is not a public website.'],
    [
      'http://169.254.169.254/latest/meta-data',
      'That address is not a public website.'
    ],
    [
      'https://example.com:8443/a',
      'Only the standard web ports can be imported.'
    ],
    [`https://example.com/${'a'.repeat(2100)}`, 'That address is too long.']
  ])('refuses %j', (text, message) => {
    expect.assertions(2)
    try {
      parseImportUrl(text)
    } catch (error) {
      expect(error).toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } })
      expect(error).toHaveProperty('message', message)
    }
  })
})
