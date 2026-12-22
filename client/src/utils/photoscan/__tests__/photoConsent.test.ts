import { PHOTO_CONSENT_KEY, allowModel, modelAllowed } from '../consent'

/* Explicit permission before the model download (A.1, Global Guardrails). */

beforeEach(() => localStorage.clear())

it('is not allowed until the person says so, and then it is remembered', () => {
  expect(modelAllowed()).toBe(false)
  allowModel()
  expect(modelAllowed()).toBe(true)
  expect(localStorage.getItem(PHOTO_CONSENT_KEY)).toBe('true')
})

it('treats anything stored but true as not allowed', () => {
  localStorage.setItem(PHOTO_CONSENT_KEY, '"yes"')
  expect(modelAllowed()).toBe(false)
})
