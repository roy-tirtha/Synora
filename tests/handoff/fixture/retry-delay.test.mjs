import assert from 'node:assert/strict'
import { test } from 'node:test'
import { retryDelayMs } from './retry-delay.mjs'

test('zero requests an immediate retry', () => {
  assert.equal(retryDelayMs(0), 0)
})

test('positive whole milliseconds are preserved', () => {
  assert.equal(retryDelayMs(250), 250)
})

test('absent delays fall back to one second', () => {
  for (const value of [undefined, null]) assert.equal(retryDelayMs(value), 1_000)
})

test('negative, fractional, and unsafe numbers fall back', () => {
  for (const value of [-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(retryDelayMs(value), 1_000)
  }
})

test('nonnumeric values fall back without coercion', () => {
  for (const value of ['250', '0', true, {}, []]) assert.equal(retryDelayMs(value), 1_000)
})
