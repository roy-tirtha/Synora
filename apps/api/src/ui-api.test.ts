import { mkdtempSync, rmSync } from 'node:fs'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { GeniffyError } from './geniffy.ts'
import { Handoffs } from './handoffs.ts'
import { uiRoute } from './ui-api.ts'
import type { UiDependencies } from './ui-api.ts'

const tempDirs: string[] = []

function makeStore() {
  const dir = mkdtempSync(join(tmpdir(), 'synora-ui-test-'))
  tempDirs.push(dir)
  return new Handoffs(join(dir, 'activity.sqlite'), async () => ({
    fetchSource: async () => ({
      provider: { id: 's1', title: 't', text: '{}', next: null },
    }),
  }))
}

afterEach(() => {
  while (tempDirs.length) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

async function invokeUi(
  method: string,
  path: string,
  {
    body,
    headers = {},
    env = {},
    deps = {},
    store,
  }: {
    body?: unknown
    headers?: Record<string, string>
    env?: NodeJS.ProcessEnv
    deps?: UiDependencies
    store?: Handoffs
  } = {},
) {
  const payload = body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body)
  const req = Readable.from(payload ? [Buffer.from(payload)] : []) as unknown as IncomingMessage
  Object.assign(req, new IncomingMessage(new Socket()))
  req.method = method
  req.url = path
  req.headers = {
    host: '127.0.0.1:4310',
    ...(payload ? { 'content-type': 'application/json' } : {}),
    ...headers,
  }
  const res = new ServerResponse(req)
  let rawBody = ''
  res.end = ((chunk?: unknown) => {
    if (chunk !== undefined && chunk !== null) rawBody += String(chunk)
    return res
  }) as ServerResponse['end']

  const targetStore = store ?? makeStore()
  await uiRoute(req, res, () => targetStore, env, deps)
  return {
    status: res.statusCode,
    json: rawBody ? JSON.parse(rawBody) as Record<string, unknown> : null,
  }
}

function fakeGeniffyClient() {
  return {
    connection: { provider: { limited: true as const }, requestId: 'req-conn-1' },
    list: vi.fn(async () => ({
      provider: {
        memories: [{ id: 42760, text: 'Explicit zero stays 0 ms.', kind: 'rule', status: 'current', saidAt: null, learnedAt: '2026-12-19T17:26:09Z', source: null }],
        total: 1,
        next: null,
      },
      requestId: 'req-list-1',
    })),
    search: vi.fn(async () => ({
      provider: { memories: [], total: 0, next: null, saved: [], lessons: [] },
      requestId: 'req-search-1',
    })),
    fetchMemory: vi.fn(async (id: number) => ({
      provider: {
        memory: { id, text: 'Explicit zero stays 0 ms.', kind: 'rule', status: 'current', saidAt: null, learnedAt: null, source: null },
        quote: 'zero kept',
        history: [{ status: 'struck', id: 41895 }],
      },
      requestId: 'req-mem-1',
    })),
    briefing: vi.fn(async (cue: string) => ({
      provider: { briefing: `Briefing for: ${cue}`, memories: [], lessons: [], attempts: [] },
      requestId: 'req-brief-1',
    })),
    remember: vi.fn(async (note: { title: string; text: string }) => ({
      provider: { id: 'src-new-1', title: note.title, status: 'reading' as const, addedAt: '2026-12-20T12:00:00Z' },
      requestId: 'req-rem-1',
    })),
    correct: vi.fn(async () => ({
      provider: { corrected: true, already_marked: false },
      requestId: 'req-corr-1',
    })),
    review: vi.fn(async () => ({
      provider: { items: [{ id: 3138 }], reviewFirst: false, waiting: 6 },
      requestId: 'req-rev-1',
    })),
    findings: vi.fn(async () => ({ provider: [], requestId: 'req-find-1' })),
    skills: vi.fn(async () => ({ provider: [{ id: 3138, title: 'Zero guard' }], requestId: 'req-skill-1' })),
    sourceStatus: vi.fn(async (id: string) => ({
      provider: { id, title: 'Handoff', status: 'learned' as const, addedAt: '2026-12-20T08:01:51Z' },
    })),
    fetchSource: vi.fn(async (id: string) => ({
      provider: {
        id,
        title: 'Handoff',
        text: JSON.stringify({
          schema: 'synora.handoff.v1',
          from: 'codex',
          to: 'opencode',
          model: 'GPT-6',
          task: 'phase03-ack-fixture',
          context: 'Validate zero-delay guard.',
          verifiedSolutions: ['Safe-int guard (5/5)'],
          failedAttempts: ['Nullish (3/5)'],
          continuation: ['Acknowledge receipt'],
        }),
        next: null,
      },
      requestId: 'req-src-1',
    })),
  }
}

describe('/api/ui/* boundaries and endpoints', () => {
  test('rejects non-loopback hosts and disallowed origins', async () => {
    const badHost = await invokeUi('GET', '/api/ui/evidence', { headers: { host: 'evil.example:4310' } })
    expect(badHost.status).toBe(403)
    expect(badHost.json?.error).toBe('loopback-only')

    const badOrigin = await invokeUi('GET', '/api/ui/evidence', { headers: { origin: 'https://evil.example' } })
    expect(badOrigin.status).toBe(403)
    expect(badOrigin.json?.error).toBe('origin-not-allowed')

    const okOrigin = await invokeUi('GET', '/api/ui/evidence', { headers: { origin: 'http://127.0.0.1:5173' } })
    expect(okOrigin.status).toBe(200)
  })

  test('status reports unconfigured or ready Geniffy without leaking secrets', async () => {
    const unconfigured = await invokeUi('GET', '/api/ui/status', {
      env: { GENIFFY_SPACE: 'synora' },
    })
    expect(unconfigured.status).toBe(200)
    expect((unconfigured.json?.provider as Record<string, unknown> | undefined)?.state).toBe('unconfigured')

    const secretBackend = 'gnf_live_TEST_BACKEND_SECRET_DO_NOT_LEAK'
    const secretCodex = 'gnf_live_TEST_CODEX_SECRET_DO_NOT_LEAK'
    const client = fakeGeniffyClient()
    const ready = await invokeUi('GET', '/api/ui/status', {
      env: {
        GENIFFY_SPACE: 'synora',
        GENIFFY_BACKEND_KEY: secretBackend,
        GENIFFY_CODEX_KEY: secretCodex,
      },
      deps: { connectClient: async () => client as never },
    })
    expect(ready.status).toBe(200)
    const serialized = JSON.stringify(ready.json)
    expect(serialized).not.toContain('TEST_BACKEND_SECRET')
    expect(serialized).not.toContain('TEST_CODEX_SECRET')
    expect((ready.json?.provider as Record<string, unknown> | undefined)?.state).toBe('ready')
    const agents = ready.json?.agents as Array<Record<string, unknown>>
    expect(agents.find((agent) => agent.id === 'codex')?.status).toBe('unverified')
    expect(agents.find((agent) => agent.id === 'opencode')?.status).toBe('unverified')
    expect(agents.find((agent) => agent.id === 'antigravity')?.status).toBe('unverified')
  })

  test('memories, briefing, review, source parsing, and evidence routes work', async () => {
    const client = fakeGeniffyClient()
    const deps = { connectClient: async () => client as never }

    const listRes = await invokeUi('GET', '/api/ui/memories?limit=10', { deps })
    expect(listRes.status).toBe(200)
    expect((listRes.json?.memories as unknown[] | undefined)?.length).toBe(1)

    const detailRes = await invokeUi('GET', '/api/ui/memories/42760', { deps })
    expect(detailRes.status).toBe(200)
    expect(detailRes.json?.quote).toBe('zero kept')

    const briefRes = await invokeUi('POST', '/api/ui/briefing', { body: { cue: 'zero delay' }, deps })
    expect(briefRes.status).toBe(200)
    expect(briefRes.json?.briefing).toContain('zero delay')

    const revRes = await invokeUi('GET', '/api/ui/review', { deps })
    expect(revRes.status).toBe(200)
    expect(revRes.json?.reviewFirst).toBe(false)
    expect(revRes.json?.waiting).toBe(6)

    const srcRes = await invokeUi('GET', '/api/ui/sources/f91d6c86', { deps })
    expect(srcRes.status).toBe(200)
    expect(srcRes.json?.parsedKind).toBe('handoff')
    expect((srcRes.json?.handoffNote as Record<string, unknown> | undefined)?.task).toBe('phase03-ack-fixture')

    const evRes = await invokeUi('GET', '/api/ui/evidence')
    expect(evRes.status).toBe(200)
    const p2 = evRes.json?.phase02 as Record<string, Record<string, unknown>>
    expect(p2.off.wallSeconds).toBe(13.39)
    expect(p2.on.wallSeconds).toBe(20.12)
  })

  test('requires explicit human confirmation for memory capture and correction', async () => {
    const client = fakeGeniffyClient()
    const deps = { connectClient: async () => client as never }

    const unconfirmedCapture = await invokeUi('POST', '/api/ui/memories', {
      body: { title: 'Note', text: 'Content', confirmed: false },
      deps,
    })
    expect(unconfirmedCapture.status).toBe(400)
    expect(unconfirmedCapture.json?.error).toBe('confirmation-required')
    expect(client.remember).not.toHaveBeenCalled()

    const confirmedCapture = await invokeUi('POST', '/api/ui/memories', {
      body: { title: 'Note', text: 'Content', confirmed: true },
      deps,
    })
    expect(confirmedCapture.status).toBe(200)
    expect(client.remember).toHaveBeenCalledTimes(1)

    const unconfirmedCorrect = await invokeUi('POST', '/api/ui/memories/41895/correct', {
      body: { text: 'Updated rule', confirmed: false },
      deps,
    })
    expect(unconfirmedCorrect.status).toBe(400)
    expect(client.correct).not.toHaveBeenCalled()

    const confirmedCorrect = await invokeUi('POST', '/api/ui/memories/41895/correct', {
      body: { text: 'Updated rule', confirmed: true },
      deps,
    })
    expect(confirmedCorrect.status).toBe(200)
    expect(client.correct).toHaveBeenCalledWith(41895, 'Updated rule')
  })

  test('rejects malformed fixture capture and correction before provider writes', async () => {
    const client = fakeGeniffyClient()
    const deps = { connectClient: async () => client as never }
    const requests = [
      ['POST', '/api/ui/memories', { title: '', text: 'Fixture', confirmed: true }],
      ['POST', '/api/ui/memories', { title: 'Fixture', text: '', confirmed: true }],
      ['POST', '/api/ui/memories', { title: 'Fixture', text: 'Fixture', confirmed: true, extra: 'unexpected' }],
      ['POST', '/api/ui/memories/0/correct', { text: 'Fixture', confirmed: true }],
      ['POST', '/api/ui/memories/41895/correct', { text: '', confirmed: true }],
      ['POST', '/api/ui/memories/41895/correct', { text: 'Fixture', confirmed: 'yes' }],
    ] as const
    for (const [method, path, body] of requests) {
      const result = await invokeUi(method, path, { body, deps })
      expect(result.status).toBeGreaterThanOrEqual(400)
    }
    expect(client.remember).not.toHaveBeenCalled()
    expect(client.correct).not.toHaveBeenCalled()
  })

  test('maps upstream GeniffyError to sanitized 503 response', async () => {
    const res = await invokeUi('POST', '/api/ui/briefing', {
      body: { cue: 'check outage' },
      deps: {
        connectClient: async () => {
          throw new GeniffyError('rate-limited', 'Geniffy rate limit reached.', true, 'req-429', 429)
        },
      },
    })
    expect(res.status).toBe(503)
    expect(res.json?.error).toBe('rate-limited')
    expect(res.json?.retryable).toBe(true)
    expect(res.json?.requestId).toBe('req-429')
  })
})
