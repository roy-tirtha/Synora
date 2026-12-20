import { createServer } from 'node:http'
import { HEALTH_PATH } from '@synora/contracts'
import type { HealthResponse } from '@synora/contracts'
import { handoffRoute, openStore } from './handoff-api.ts'
import type { Handoffs } from './handoffs.ts'
import { uiRoute } from './ui-api.ts'

const health = {
  service: 'synora-api',
  status: 'ok',
  provider: { name: 'geniffy', status: 'not-integrated' },
} satisfies HealthResponse

export function createApiServer(env = process.env) {
  let store: Handoffs | undefined
  const server = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.setHeader('Cache-Control', 'no-store')

    if (/^\/api\/ui(?:\/|$|\?)/.test(request.url ?? '')) {
      void uiRoute(request, response, () => store ??= openStore(env), env)
      return
    }

    if (/^\/api\/(handoffs|activity)(?:[/?]|$)/.test(request.url ?? '')) {
      void handoffRoute(request, response, () => store ??= openStore(env), env)
      return
    }

    if (request.url?.split('?', 1)[0] !== HEALTH_PATH) {
      response.writeHead(404).end(JSON.stringify({ error: 'not-found' }))
      return
    }

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'method-not-allowed' }))
      return
    }

    response.writeHead(200).end(JSON.stringify(health))
  })
  server.requestTimeout = 15_000
  server.once('close', () => store?.db.close())
  return server
}
