import { describe, expect, test } from 'vitest'
import { DEFAULT_API_PORT, isHealthResponse, parseApiPort } from './index.ts'

describe('health contract', () => {
  test('recognizes API liveness with Geniffy integration pending', () => {
    expect(isHealthResponse({
      service: 'synora-api',
      status: 'ok',
      provider: { name: 'geniffy', status: 'not-integrated' },
    })).toBe(true)
  })

  test.each([null, {}, [], 'ok', { service: 'synora-api', status: 'ok' }])(
    'rejects malformed payload %j',
    (payload) => expect(isHealthResponse(payload)).toBe(false),
  )
})

describe('API port', () => {
  test('uses the default only when the variable is absent', () => {
    expect(parseApiPort(undefined)).toBe(DEFAULT_API_PORT)
    expect(parseApiPort('65535')).toBe(65_535)
  })

  test.each(['', ' 4310', '0', '65536', '1.5', '1e3', 'invalid'])(
    'rejects invalid port %j',
    (value) => expect(() => parseApiPort(value)).toThrow('SYNORA_API_PORT'),
  )
})
