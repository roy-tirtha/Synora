import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { describe, expect, test, vi } from 'vitest'
import { HEALTH_PATH, isHealthResponse } from '@synora/contracts'
import { createApiServer } from './server.ts'

function dispatch(method: string, path: string) {
  const server = createApiServer()
  const socket = new Socket()
  const request = new IncomingMessage(socket)
  request.method = method
  request.url = path
  const response = new ServerResponse(request)
  const end = vi.spyOn(response, 'end')

  try {
    server.emit('request', request, response)
    return { response, body: end.mock.calls[0]?.[0] }
  } finally {
    socket.destroy()
  }
}

describe('HTTP health routing', () => {
  test('returns the health contract with a pending provider', () => {
    const { response, body } = dispatch('GET', HEALTH_PATH)
    expect(response.statusCode).toBe(200)
    expect(response.getHeader('content-type')).toContain('application/json')
    expect(response.getHeader('cache-control')).toBe('no-store')
    expect(typeof body === 'string' && isHealthResponse(JSON.parse(body))).toBe(true)
  })

  test('rejects unsupported methods and unknown routes', () => {
    const { response } = dispatch('POST', HEALTH_PATH)
    expect(response.statusCode).toBe(405)
    expect(response.getHeader('allow')).toBe('GET')
    expect(dispatch('GET', '/unknown').response.statusCode).toBe(404)
  })
})
