import { createHash, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { HandoffAgent, HandoffReceipt } from '@synora/contracts'
import { configuredProject, GeniffyClient, GeniffyError } from './geniffy.ts'
import { ApiError, Handoffs, fields, sourceId, string } from './handoffs.ts'

function authenticate(req: IncomingMessage, env: NodeJS.ProcessEnv): HandoffAgent {
  if (req.headers.origin || !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? '')) throw new ApiError(403, 'local-agent-only')
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) throw new ApiError(401, 'unauthorized')
  const supplied = Buffer.from(header.slice(7))
  const keys = [env.GENIFFY_CODEX_KEY, env.GENIFFY_OPENCODE_KEY]
  if (keys[0] && keys[0] === keys[1]) throw new ApiError(503, 'ambiguous-identity')
  for (const [index, key] of keys.entries()) {
    if (!key || !/^gnf_live_[A-Za-z0-9_-]+$/.test(key)) continue
    const expected = Buffer.from(key)
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) return index === 0 ? 'codex' : 'opencode'
  }
  throw new ApiError(401, 'unauthorized')
}

async function body(req: IncomingMessage) {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') throw new ApiError(415, 'json-required')
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > 4096) {
      req.resume()
      throw new ApiError(413, 'request-too-large')
    }
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) as unknown }
  catch { throw new ApiError(400, 'invalid-json') }
}

export function openStore(env: NodeJS.ProcessEnv) {
  const scope = createHash('sha256').update(JSON.stringify([env.GENIFFY_SPACE, configuredProject(env)])).digest('hex')
  const directory = env.SYNORA_ACTIVITY_DIR ?? fileURLToPath(new URL('../../../.synora/', import.meta.url))
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  let client: Promise<GeniffyClient> | undefined
  return new Handoffs(join(directory, scope + '.sqlite'), () => {
    client ??= GeniffyClient.connect(env).catch(error => {
      client = undefined
      throw error
    })
    return client
  })
}

export async function handoffRoute(req: IncomingMessage, res: ServerResponse, store: () => Handoffs, env: NodeJS.ProcessEnv) {
  try {
    const actor = authenticate(req, env)
    const url = new URL(req.url!, 'http://localhost')
    const path = url.pathname
    let result
    if (path === '/api/activity') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      for (const k of url.searchParams.keys()) {
        if (!['after', 'handoffId'].includes(k) || url.searchParams.getAll(k).length !== 1) throw new ApiError(400, 'invalid-query')
      }
      const cursor = url.searchParams.get('after') ?? '0'
      if (!/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor))) throw new ApiError(400, 'invalid-cursor')
      result = store().history(Number(cursor), url.searchParams.has('handoffId') ? sourceId(url.searchParams.get('handoffId')) : undefined)
    } else {
      const match = /^\/api\/handoffs\/([\w-]{1,128})\/(retrieve|acknowledge|complete|fail)$/.exec(path)
      if (!match && path !== '/api/handoffs') throw new ApiError(404, 'not-found')
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new ApiError(405, 'method-not-allowed')
      }
      if (url.search) throw new ApiError(400, 'invalid-query')
      const data = await body(req)
      if (match?.[2] === 'retrieve') {
        result = await store().retrieve(actor, match[1]!, string(fields(data, ['model']).model, 128))
      } else {
        const ref = sourceId(fields(data, ['sourceId']).sourceId)
        if (match) {
          const actions: Record<string, HandoffReceipt['state']> = {
            acknowledge: 'acknowledged', complete: 'completed', fail: 'failed'
          }
          result = await store().transition(actor, match[1]!, actions[match[2]!]!, ref)
        } else {
          result = await store().create(actor, ref)
        }
      }
    }
    res.writeHead(200).end(JSON.stringify(result))
  } catch (error) {
    const status = error instanceof ApiError ? error.status : error instanceof GeniffyError ? 503 : 500
    const code = error instanceof ApiError ? error.message : error instanceof GeniffyError ? error.code : 'internal-error'
    res.writeHead(status).end(JSON.stringify({ error: code }))
  }
}
