import { describe, expect, it, vi } from 'vitest'
import { GeniffyClient } from './geniffy.ts'

// These values exist only in the transport tests.
const testKey = ['gnf', 'live', 'transport-fixture'].join('_')
const env = { GENIFFY_BACKEND_KEY: testKey, GENIFFY_SPACE: 'synora' }
const empty = { memories: [], total: 0 }
const memory = {
  id: 7, text: 'A synthetic fix.', kind: 'detail', status: 'current',
  said_at: '2026-12-19T00:00:00Z', source: { id: 'fixture-source', kind: 'note', title: 'Fixture' },
}

function json(value: unknown, status = 200, id = 'fixture-request') {
  return Response.json(value, { status, headers: { 'X-Request-ID': id } })
}

function transport(...responses: Response[]) {
  const fetcher = vi.fn<typeof fetch>()
  for (const response of responses) fetcher.mockResolvedValueOnce(response)
  return fetcher
}

function scoped(...responses: Response[]) {
  return transport(json({ limited: true }), json(empty), ...responses)
}

describe('Geniffy adapter with test transport', () => {
  it('refuses account-wide keys without reading the data plane', async () => {
    const fetcher = transport(json({ limited: false }))
    await expect(GeniffyClient.connect(env, undefined, { fetcher })).rejects.toMatchObject({ code: 'unauthorized' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('verifies the named data plane and the alternate-space denial', async () => {
    const fetcher = scoped(json({ error: { code: 'out_of_scope' } }, 403))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.verifyScopeIsolation()).resolves.toMatchObject({ denied: true, requestId: 'fixture-request' })
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      'https://api.geniffy.com/v1/me',
      'https://api.geniffy.com/v1/memories?limit=1',
      'https://api.geniffy.com/v1/memories?limit=1&space=synora-scope-control',
    ])
    expect(fetcher.mock.calls.every(([, init]) => new Headers(init?.headers).get('x-geniffy-space') === 'synora')).toBe(true)
  })

  it('rejects missing credentials and a key denied by the data plane', async () => {
    const fetcher = transport(json({ limited: true }), json({}, 403))
    await expect(GeniffyClient.connect({}, undefined, { fetcher })).rejects.toMatchObject({ code: 'not-configured' })
    await expect(GeniffyClient.connect(env, undefined, { fetcher })).rejects.toMatchObject({ code: 'unauthorized', httpStatus: 403 })
  })

  it('keeps source, timestamp, quote, and request ID from the provider response', async () => {
    const fetcher = scoped(json({ memory: { ...memory, quote: 'Exact sentence.' }, history: [] }))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.fetchMemory(7)).resolves.toMatchObject({
      requestId: 'fixture-request',
      provider: { quote: 'Exact sentence.', memory: { id: 7, saidAt: memory.said_at, source: { id: 'fixture-source' } } },
    })
  })

  it('builds documented briefing, search, note, and correction requests without accepting a body space', async () => {
    const fetcher = scoped(
      json({ briefing: 'fixture', memories: [memory], lessons: [] }),
      json({ ...empty, saved: [{ text: 'Saved passage.' }] }),
      json({ source: { id: 'fixture-source', title: 'Fixture', status: 'reading' } }, 201),
      json({ corrected: 7 }),
    )
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.briefing('Phase 02')).resolves.toMatchObject({ provider: { briefing: 'fixture' } })
    await expect(client.search('test')).resolves.toMatchObject({ provider: { total: 0, saved: [{ text: 'Saved passage.' }] } })
    const note = { text: 'Synthetic note.', title: 'Fixture', externalId: 'run-one', space: 'wrong' }
    await expect(client.remember(note)).resolves.toMatchObject({ provider: { status: 'reading' } })
    await expect(client.correct(7, 'Replacement.')).resolves.toMatchObject({ provider: { corrected: 7 } })
    expect(fetcher.mock.calls.slice(2).map(([, init]) => JSON.parse(String(init?.body)))).toEqual([
      { cue: 'Phase 02', project: 'Synora' },
      { q: 'test', limit: 10 },
      { text: note.text, title: note.title, external_id: note.externalId, labels: { project: 'Synora' } },
      { text: 'Replacement.' },
    ])
  })

  it('reads Review without opening a decision route', async () => {
    const fetcher = scoped(json({ items: [{ id: 7 }], review_first: true, waiting: 1 }))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.review()).resolves.toMatchObject({ provider: { reviewFirst: true, waiting: 1 } })
    expect(fetcher.mock.calls[2]).toEqual([
      'https://api.geniffy.com/v1/review?project=Synora&limit=20', expect.objectContaining({ method: 'GET' }),
    ])
  })

  it('uses the configured project label without changing the space routing header', async () => {
    const fetcher = scoped(json({ skills: [] }))
    const client = await GeniffyClient.connect({ ...env, GENIFFY_PROJECT: 'Synthetic Project' }, undefined, { fetcher })
    await client.skills()
    const [url, init] = fetcher.mock.calls[2] ?? []
    expect(url).toBe('https://api.geniffy.com/v1/skills?project=Synthetic+Project&limit=20')
    expect(new Headers(init?.headers).get('x-geniffy-space')).toBe('synora')
  })

  it('reads a saved source page without treating it as a learned record', async () => {
    const fetcher = scoped(json({ id: 'fixture-source', title: 'Fixture', text: 'Exact source text.', next: 20 }))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.fetchSource('fixture-source', 0, 20)).resolves.toMatchObject({
      provider: { text: 'Exact source text.', next: 20 },
    })
    expect(() => client.fetchSource('../memories')).toThrow('Invalid Geniffy source ID.')
    expect(fetcher.mock.calls[2]?.[0]).toBe('https://api.geniffy.com/v1/sources/fixture-source/text?offset=0&limit=20')
  })

  it('fails invalid payloads and redacts provider error contents', async () => {
    const fetcher = scoped(json({ ...empty, memories: [{ id: 'invalid' }] }), json({ error: { message: testKey } }, 429))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.list()).rejects.toMatchObject({ code: 'invalid-response' })
    await expect(client.list()).rejects.toMatchObject({ code: 'rate-limited', message: 'Geniffy rate limit reached.' })
  })

  it('leaves ambiguous writes for reconciliation and never replays them', async () => {
    const fetcher = scoped(json({}, 502))
    const client = await GeniffyClient.connect(env, undefined, { fetcher })
    await expect(client.correct(7, 'Replacement.')).rejects.toMatchObject({ code: 'unknown-outcome', retryable: false })
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher.mock.calls[2]?.[1]).toMatchObject({ redirect: 'manual' })
  })

  it('aborts a read stalled after response headers', async () => {
    const fetcher = scoped()
    fetcher.mockImplementationOnce(async (_url, init) => new Response(new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason), { once: true })
      },
    })))
    const client = await GeniffyClient.connect(env, undefined, { fetcher, timeoutMs: 30 })
    await expect(client.list()).rejects.toMatchObject({ code: 'timeout', retryable: true })
  })
})
