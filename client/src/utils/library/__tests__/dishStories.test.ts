import {
  COOKABLE_CATALOGUE_IDS,
  catalogueIdForRecipe,
  clearStoryCache,
  loadDishStory,
  parseStory,
  storyEntries,
  storyShardUrl
} from '../dishStories'

const originalFetch = global.fetch

type Body = unknown

const respond = (
  body: Body,
  ok = true
): jest.Mock<Promise<{ ok: boolean; json: () => Promise<Body> }>> => {
  const mock = jest.fn(() => Promise.resolve({ ok, json: async () => body }))
  global.fetch = mock as unknown as typeof fetch
  return mock
}

afterEach(() => {
  global.fetch = originalFetch
  clearStoryCache()
})

describe('catalogueIdForRecipe', () => {
  it('maps cookable recipes whose name is a catalogue dish', () => {
    expect(catalogueIdForRecipe('spaghetti-bolognese')).toBe('spag-bol')
    expect(catalogueIdForRecipe('butter-chicken')).toBe('butter-chicken')
    expect(catalogueIdForRecipe('shaking-beef')).toBe('shaking-beef')
    expect(catalogueIdForRecipe('shakshuka')).toBe('shakshouka')
    expect(Object.keys(COOKABLE_CATALOGUE_IDS)).toHaveLength(4)
  })

  it('gives no catalogue id for other, custom or imported recipes', () => {
    expect(catalogueIdForRecipe('dahl')).toBeNull()
    expect(catalogueIdForRecipe('imported-123')).toBeNull()
    expect(catalogueIdForRecipe('toString')).toBeNull()
  })
})

describe('storyShardUrl', () => {
  it('picks the shard by the first character of the id, lower case', () => {
    expect(storyShardUrl('spag-bol')).toBe('/dishStories/s.json')
    expect(storyShardUrl('Old-fashioned')).toBe('/dishStories/o.json')
    expect(storyShardUrl('1-august-weggen')).toBe('/dishStories/1.json')
  })
})

describe('parseStory', () => {
  it('keeps the seven fields that hold text, trimmed', () => {
    expect(
      parseStory({
        who: ' Bars. ',
        what: 'A whiskey cocktail.',
        where: 'The United States.',
        how: 'Stirred.',
        why: 'A drink.',
        when: 'Any time.',
        disambiguation: 'Not the page.',
        cuisine: 'ignored'
      })
    ).toEqual({
      who: 'Bars.',
      what: 'A whiskey cocktail.',
      where: 'The United States.',
      how: 'Stirred.',
      why: 'A drink.',
      when: 'Any time.',
      disambiguation: 'Not the page.'
    })
  })

  it('drops null, blank and non-text fields', () => {
    expect(
      parseStory({ who: null, what: 'Soup', where: '   ', how: 4, why: [] })
    ).toEqual({ what: 'Soup' })
  })

  it('is null when nothing is left or the value is not a record', () => {
    expect(parseStory({ who: null, what: '' })).toBeNull()
    expect(parseStory(null)).toBeNull()
    expect(parseStory('text')).toBeNull()
    expect(parseStory(['who'])).toBeNull()
  })
})

describe('storyEntries', () => {
  it('lists present fields in catalogue order', () => {
    expect(
      storyEntries({ when: 'Easter.', who: 'Bars.', disambiguation: 'Other.' })
    ).toEqual([
      { field: 'who', text: 'Bars.' },
      { field: 'when', text: 'Easter.' },
      { field: 'disambiguation', text: 'Other.' }
    ])
  })

  it('is empty without a story', () => {
    expect(storyEntries(null)).toEqual([])
  })
})

describe('loadDishStory', () => {
  it('fetches the shard once and reads the record from it', async () => {
    const mock = respond({
      'spag-bol': { who: 'Italian kitchens.', what: 'Ragù with pasta' },
      shawarma: { what: 'A wrap.' }
    })
    await expect(loadDishStory('spag-bol')).resolves.toEqual({
      who: 'Italian kitchens.',
      what: 'Ragù with pasta'
    })
    await expect(loadDishStory('shawarma')).resolves.toEqual({
      what: 'A wrap.'
    })
    await expect(loadDishStory('souvlaki-missing')).resolves.toBeNull()
    expect(mock).toHaveBeenCalledTimes(1)
    expect(mock).toHaveBeenCalledWith('/dishStories/s.json')
  })

  it('is null when the record has none of the fields', async () => {
    respond({ empty: { who: null } })
    await expect(loadDishStory('empty')).resolves.toBeNull()
  })

  it('is null when the shard is not an object', async () => {
    respond(['not', 'a', 'shard'])
    await expect(loadDishStory('odd')).resolves.toBeNull()
  })

  it('is null for an id that cannot name a shard, without fetching', async () => {
    const mock = respond({})
    await expect(loadDishStory('')).resolves.toBeNull()
    await expect(loadDishStory('-dash')).resolves.toBeNull()
    expect(mock).not.toHaveBeenCalled()
  })

  it('is null when the shard fails to load, and tries again next time', async () => {
    const mock = respond({}, false)
    await expect(loadDishStory('butter-chicken')).resolves.toBeNull()
    await Promise.resolve()
    respond({ 'butter-chicken': { where: 'India' } })
    await expect(loadDishStory('butter-chicken')).resolves.toEqual({
      where: 'India'
    })
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('is null when the network rejects', async () => {
    global.fetch = jest.fn(() =>
      Promise.reject(new Error('offline'))
    ) as unknown as typeof fetch
    await expect(loadDishStory('butter-chicken')).resolves.toBeNull()
  })
})

describe('loadDishStory cache races', () => {
  it('keeps a newer load when an older load of the same shard fails late', async () => {
    let fail: (error: Error) => void = () => undefined
    global.fetch = jest.fn(
      () =>
        new Promise((_, reject) => {
          fail = reject
        })
    ) as unknown as typeof fetch
    const first = loadDishStory('butter-chicken')
    clearStoryCache()
    respond({ 'butter-chicken': { where: 'India' } })
    await expect(loadDishStory('butter-chicken')).resolves.toEqual({
      where: 'India'
    })
    fail(new Error('late'))
    await expect(first).resolves.toBeNull()
    const mock = global.fetch as unknown as jest.Mock
    await expect(loadDishStory('butter-chicken')).resolves.toEqual({
      where: 'India'
    })
    expect(mock).toHaveBeenCalledTimes(1)
  })
})
