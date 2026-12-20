import { mkdtempSync, rmSync } from 'node:fs'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { handoffRoute } from './handoff-api.ts'
import { Handoffs } from './handoffs.ts'
import { GeniffyError } from './geniffy.ts'

const note = {
  schema: 'synora.handoff.v1', from: 'codex', to: 'opencode', model: 'fixture-sender', task: 'synthetic',
  context: 'Fixture task', verifiedSolutions: ['Passed check'], failedAttempts: ['Failed check'], continuation: ['Continue']
}
const model = 'fixture-recipient'
const env = { GENIFFY_CODEX_KEY: 'gnf_live_' + 'sender', GENIFFY_OPENCODE_KEY: 'gnf_live_' + 'recipient' }
const valid = { sourceId: 'fixture' }
const base = '/api/handoffs'
const sources = new Map<string, string>()
let directory: string
let store: Handoffs
function open() {
  return new Handoffs(join(directory, 'events.sqlite'), async () => ({
    async fetchSource(id) {
      if (id === 'unavailable') throw new GeniffyError('timeout', 'Timeout')
      return { provider: { id, title: 'fixture', text: sources.get(id) ?? '', next: id === 'partial' ? 1 : null } }
    }
  }))
}

async function request(path: string, data?: unknown, actor = 'recipient', options: {
  method?: string; headers?: Record<string, string>; raw?: string
} = {}) {
  const socket = new Socket()
  const req = new IncomingMessage(socket)
  req.url = path
  req.method = options.method ?? (data === undefined ? 'GET' : 'POST')
  req.headers = { host: 'localhost', authorization: 'Bearer gnf_live_' + actor, 'content-type': 'application/json', ...options.headers }
  if (data !== undefined) req.push(Buffer.from(options.raw ?? JSON.stringify(data)))
  req.push(null)
  const res = new ServerResponse(req)
  let body = ''
  res.end = ((chunk: string) => { body = chunk; return res }) as typeof res.end
  try {
    await handoffRoute(req, res, () => store, env)
    return { status: res.statusCode, body: JSON.parse(body) }
  } finally { socket.destroy() }
}
const create = () => request(base, valid, 'sender')
const retrieve = () => request(base + '/fixture/retrieve', { model })
const ack = () => request(base + '/fixture/acknowledge', { sourceId: 'acknowledged' })
const complete = () => request(base + '/fixture/complete', { sourceId: 'completed' })
const fail = () => request(base + '/fixture/fail', { sourceId: 'failed' })
const history = () => request('/api/activity')

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'synora-test-'))
  store = open()
  sources.clear()
  sources.set('fixture', JSON.stringify(note))
  for (const state of ['acknowledged', 'completed', 'failed']) {
    sources.set(state, JSON.stringify({ schema: 'synora.receipt.v1', handoffId: 'fixture', state, agent: 'opencode', model, detail: 'Observed fixture result' }))
  }
})
afterEach(() => { store.db.close(); rmSync(directory, { recursive: true, force: true }) })

describe('synthetic Phase 03 API', () => {
  test('binds task, source and actor to each event and persists across restart', async () => {
    const initial = await create()
    expect(initial.status).toBe(200)
    expect(await create()).toEqual(initial)
    expect((await retrieve()).body.context).toEqual(note)
    const acks = await Promise.all([ack(), ack(), ack()])
    expect(acks.every(a => a.status === 200 && a.body.event.sequence === 3)).toBe(true)
    store.db.close()
    store = open()
    expect(await ack()).toEqual(acks[0])
    expect((await complete()).status).toBe(200)
    expect((await fail()).status).toBe(409)
    const { events } = (await history()).body
    expect(events.map((e: { state: string }) => e.state)).toEqual(['pending', 'retrieved', 'acknowledged', 'completed'])
    expect(events.map((e: { sourceId: string }) => e.sourceId)).toEqual(['fixture', 'fixture', 'acknowledged', 'completed'])
    expect(events[2]).toMatchObject({ agent: 'opencode', model, task: 'synthetic', occurredAt: expect.stringMatching(/Z$/) })
    expect((await request('/api/activity?after=2&handoffId=fixture')).body.events).toEqual(events.slice(2))
  })

  test('enforces order, recipient identity and mutually exclusive outcomes', async () => {
    expect((await retrieve()).status).toBe(404)
    expect((await request(base, valid)).status).toBe(403)
    await create()
    expect((await request(base + '/fixture/retrieve', { model }, 'sender')).status).toBe(403)
    expect((await ack()).status).toBe(409)
    expect((await complete()).status).toBe(409)
    expect((await fail()).status).toBe(200)
    expect((await fail()).body.event.sequence).toBe(2)
    expect((await retrieve()).status).toBe(409)
  })

  test('only one terminal transition wins across independent database connections', async () => {
    await create()
    await retrieve()
    await ack()
    const other = open()
    try {
      const results = await Promise.allSettled([store.transition('opencode', 'fixture', 'completed', 'completed'), other.transition('opencode', 'fixture', 'failed', 'failed')])
      expect(results.map(r => r.status).sort()).toEqual(['fulfilled', 'rejected'])
      expect((await history()).body.events).toHaveLength(4)
    } finally { other.db.close() }
  })

  test('rejects source drift, mismatched receipts and conflicting duplicate acknowledgements', async () => {
    await create()
    sources.set('fixture', JSON.stringify({ ...note, task: 'changed' }))
    expect((await create()).status).toBe(409)
    expect((await retrieve()).status).toBe(409)
    sources.set('fixture', JSON.stringify(note))
    await retrieve()
    expect((await request(base + '/fixture/acknowledge', { sourceId: 'failed' })).status).toBe(422)
    await ack()
    sources.set('other', sources.get('acknowledged')!)
    expect((await request(base + '/fixture/acknowledge', { sourceId: 'other' })).status).toBe(409)
    expect((await history()).body.events).toHaveLength(3)
  })

  test.each([
    ['missing', 422], ['partial', 422], ['unavailable', 503], ['../invalid', 400]
  ])('reports upstream or input failure for %s without publishing events', async (sourceId, status) => {
    expect((await request(base, { sourceId }, 'sender')).status).toBe(status)
    expect((await history()).body.events).toEqual([])
  })

  test.each([{ to: 'codex' }, { schema: 'v2' }, { continuation: [] }, { failedAttempts: [null] }, { context: ' ' }, { project: 'outside' }])('rejects invalid provider note %j', async patch => {
    sources.set('fixture', JSON.stringify({ ...note, ...patch }))
    expect((await create()).status).toBe(400)
  })

  test('validates authorization, origin, route, method, query and JSON boundaries', async () => {
    expect((await request(base, valid, 'unknown')).status).toBe(401)
    for (const headers of [{ origin: 'https://example.org' }, { host: 'other.test' }] as Record<string, string>[]) {
      expect((await request(base, valid, 'sender', { headers })).status).toBe(403)
    }
    expect((await request(base)).status).toBe(405)
    expect((await request(base + '/bad')).status).toBe(404)
    expect((await request(base + '?space=other', valid)).status).toBe(400)
    expect((await request(base, { ...valid, space: 'other' })).status).toBe(400)
    expect((await request(base, valid, 'sender', { raw: '{' })).status).toBe(400)
    expect((await request(base, valid, 'sender', { raw: 'x'.repeat(4100) })).status).toBe(413)
    expect((await request(base, valid, 'sender', { headers: { 'content-type': 'text/plain' } })).status).toBe(415)
    for (const query of ['after=-1', 'after=9007199254740992', 'after=1&after=2', 'space=other']) {
      expect((await request('/api/activity?' + query)).status).toBe(400)
    }
  })

  test('pages stable history without skipping the next event', async () => {
    for (let i = 0; i < 102; i++) {
      sources.set('fixture-' + i, JSON.stringify(note))
      await store.create('codex', 'fixture-' + i)
    }
    expect((await history()).body.nextAfter).toBe(100)
    const rest = (await request('/api/activity?after=100')).body
    expect(rest.events.map((e: { sequence: number }) => e.sequence)).toEqual([101, 102])
    expect(rest.nextAfter).toBeNull()
  })
})
