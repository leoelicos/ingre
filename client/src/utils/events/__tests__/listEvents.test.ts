import {
  clearListListeners,
  onListChange,
  publishListChange
} from '../listEvents'
import { writeStored } from '../../storage/storage'
import { FLAGS_KEY } from '../../flags/flags'

/* B.18: simple in-process events for shopping list changes, behind the events flag. */

const turnOn = () => localStorage.setItem(FLAGS_KEY, JSON.stringify(['events']))

describe('B.18 list change events', () => {
  beforeEach(() => {
    localStorage.clear()
    clearListListeners()
  })

  it('tells listeners when a list value is written, if the flag is on', () => {
    turnOn()
    const seen = jest.fn()
    onListChange(seen)
    writeStored('ingre.list.extras', [{ id: 'a' }])
    expect(seen).toHaveBeenCalledWith({ key: 'ingre.list.extras' })
  })

  it('also covers the chip keys of the list', () => {
    turnOn()
    const seen = jest.fn()
    onListChange(seen)
    writeStored('ingre.chips.crossed', ['a'])
    expect(seen).toHaveBeenCalledWith({ key: 'ingre.chips.crossed' })
  })

  it('does nothing while the flag is off', () => {
    const seen = jest.fn()
    onListChange(seen)
    writeStored('ingre.list.extras', [])
    expect(seen).not.toHaveBeenCalled()
  })

  it('ignores writes that are not list changes', () => {
    turnOn()
    const seen = jest.fn()
    onListChange(seen)
    writeStored('ingre.flags', [])
    writeStored('ingre.analytics.events', [])
    expect(seen).not.toHaveBeenCalled()
  })

  it('stops telling a listener that unsubscribed', () => {
    turnOn()
    const seen = jest.fn()
    const off = onListChange(seen)
    off()
    publishListChange('ingre.list.picked')
    expect(seen).not.toHaveBeenCalled()
  })

  it('keeps going when one listener throws', () => {
    turnOn()
    const bad = jest.fn(() => {
      throw new Error('listener failed')
    })
    const good = jest.fn()
    onListChange(bad)
    onListChange(good)
    expect(() => writeStored('ingre.list.copies', [])).not.toThrow()
    expect(good).toHaveBeenCalledTimes(1)
  })
  it('publishes nothing when flags cannot be read', () => {
    turnOn()
    const seen = jest.fn()
    onListChange(seen)
    const spy = jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('storage blocked')
      })
    try {
      publishListChange('ingre.list.extras')
    } finally {
      spy.mockRestore()
    }
    expect(seen).not.toHaveBeenCalled()
  })
})
