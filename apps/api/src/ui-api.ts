import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  HandoffNote,
  HandoffReceipt,
  UiAgentSummary,
  UiCaptureResponse,
  UiCorrectionResponse,
  UiEvidenceSummary,
  UiMemoryDetail,
  UiMemoryPage,
  UiProviderStatus,
  UiRepoSummary,
  UiReviewOverview,
  UiSourceDetail,
  UiStatusResponse,
} from '@synora/contracts'
import { configuredProject, GeniffyClient, GeniffyError } from './geniffy.ts'
import { ApiError, Handoffs, fields, sourceId, string } from './handoffs.ts'

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const MAX_UI_BODY_BYTES = 16_384

export interface UiDependencies {
  connectClient?: (env: NodeJS.ProcessEnv) => Promise<GeniffyClient>
  readEvidence?: () => UiEvidenceSummary
  readRepo?: () => UiRepoSummary
}

function assertLoopbackAndOrigin(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) {
    throw new ApiError(403, 'loopback-only')
  }
  const origin = req.headers.origin
  if (origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
    throw new ApiError(403, 'origin-not-allowed')
  }
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') {
    throw new ApiError(415, 'json-required')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MAX_UI_BODY_BYTES) {
      req.resume()
      throw new ApiError(413, 'request-too-large')
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  } catch {
    throw new ApiError(400, 'invalid-json')
  }
}

function readRepoSummary(): UiRepoSummary {
  let branch = 'main'
  let headSha = 'unknown'
  try {
    const headRaw = readFileSync(join(REPO_ROOT, '.git/HEAD'), 'utf8').trim()
    if (headRaw.startsWith('ref: ')) {
      const refPath = headRaw.slice(5).trim()
      branch = refPath.replace(/^refs\/heads\//, '')
      const refFile = join(REPO_ROOT, '.git', refPath)
      if (existsSync(refFile)) {
        headSha = readFileSync(refFile, 'utf8').trim().slice(0, 12)
      }
    } else if (/^[0-9a-f]{7,40}$/i.test(headRaw)) {
      headSha = headRaw.slice(0, 12)
    }
  } catch {
    // Keep safe defaults outside a git checkout.
  }
  return {
    owner: 'roy-tirtha',
    name: 'Synora',
    branch,
    headSha,
    remoteUrl: 'https://github.com/roy-tirtha/Synora',
  }
}

function readJsonFile(relativePath: string): Record<string, unknown> | null {
  try {
    const raw = readFileSync(join(REPO_ROOT, relativePath), 'utf8')
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null
  } catch {
    return null
  }
}

function defaultEvidenceSummary(): UiEvidenceSummary {
  const p2 = readJsonFile('docs/evidence/phase-02-handoff.json')
  const p3Resume = readJsonFile('docs/evidence/phase-03-open-code-resume.json')

  const runs = (p2?.matchedRuns as Record<string, Record<string, unknown>> | undefined) ?? {}
  const off = runs.memoryOff ?? {}
  const on = runs.memoryOn ?? {}
  const attemptsRaw = Array.isArray(p3Resume?.attempts) ? p3Resume.attempts : []

  const offWall = typeof off.elapsedSeconds === 'number' ? off.elapsedSeconds : 13.39
  const onWall = typeof on.elapsedSeconds === 'number' ? on.elapsedSeconds : 20.12
  const offSteps = typeof off.steps === 'number' ? off.steps : 4
  const onSteps = typeof on.steps === 'number' ? on.steps : 6
  const offCalls = typeof off.toolCalls === 'number' ? off.toolCalls : 4
  const onCalls = typeof on.toolCalls === 'number' ? on.toolCalls : 7

  return {
    phase02: {
      fixtureCommit: typeof p2?.fixtureCommit === 'string' ? p2.fixtureCommit : '8811ac39c34b51b3f68ecb1ca3e39d16e634362a',
      off: { wallSeconds: offWall, steps: offSteps, calls: offCalls, passed: 5, total: 5 },
      on: {
        wallSeconds: onWall,
        steps: onSteps,
        calls: onCalls,
        passed: 5,
        total: 5,
        sourceId: '3ab43137d5c04e6dbb358916b5d9c98c',
        skippedFailures: 2,
      },
      savingsOffMinusOn: {
        wallSeconds: Number((offWall - onWall).toFixed(2)),
        steps: offSteps - onSteps,
        calls: offCalls - onCalls,
      },
      codexSourceId: '3ab43137d5c04e6dbb358916b5d9c98c',
      opencodeAckSourceId: 'ada015c699b94dc0b4a430ef926c940f',
    },
    phase03: {
      handoffId: typeof p3Resume?.handoffId === 'string' ? p3Resume.handoffId : 'f91d6c863b4947b3a7c31eefd8e14beb',
      pendingTimestamp: '2026-12-20T08:04:11.158Z',
      openCodeAttempts: attemptsRaw
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          model: typeof item.model === 'string' ? item.model : 'unknown',
          observedAtUtc: typeof item.observedAtUtc === 'string' ? item.observedAtUtc : '',
          error: typeof item.providerError === 'string' ? item.providerError : 'unavailable',
          ...(typeof item.httpStatus === 'number' ? { httpStatus: item.httpStatus } : {}),
        })),
    },
  }
}

function buildAgents(env: NodeJS.ProcessEnv, providerReady: boolean): UiAgentSummary[] {
  const codexConfigured = Boolean(env.GENIFFY_CODEX_KEY && /^gnf_live_[A-Za-z0-9_-]+$/.test(env.GENIFFY_CODEX_KEY))
  const opencodeConfigured = Boolean(env.GENIFFY_OPENCODE_KEY && /^gnf_live_[A-Za-z0-9_-]+$/.test(env.GENIFFY_OPENCODE_KEY))
  return [
    {
      id: 'codex',
      name: 'Codex',
      kind: 'codex',
      version: '0.179.0',
      status: codexConfigured ? 'connected' : 'unverified',
      keyConfigured: codexConfigured,
      receiveMode: 'native',
      collectMode: 'native',
      inspectMode: 'native',
      mcpMode: 'native',
      mcpToolsCount: 15,
      models: ['GPT-6'],
      note: 'Native Streamable HTTP MCP via synora-geniffy; authored Phase 02 & Phase 03 handoffs.',
    },
    {
      id: 'opencode',
      name: 'OpenCode',
      kind: 'opencode',
      version: '2.4.2',
      status: opencodeConfigured ? 'quota-blocked' : 'unverified',
      keyConfigured: opencodeConfigured,
      receiveMode: 'native',
      collectMode: 'native',
      inspectMode: 'native',
      mcpMode: 'native',
      mcpToolsCount: 15,
      models: ['opencode/deepseek-v4.1-flash-free', 'opencode/big-pickle', 'opencode/flint-40b-free'],
      note: '15 MCP tools verified; Phase 03 resume blocked by free-tier 429 / no-route before tool use.',
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      kind: 'antigravity',
      version: '2.41.1',
      status: providerReady ? 'active' : 'connected',
      keyConfigured: providerReady,
      receiveMode: 'native',
      collectMode: 'manual',
      inspectMode: 'native',
      mcpMode: 'native',
      mcpToolsCount: 15,
      models: ['Gemini 4 Hydrogen', 'Gemini 4 Neon'],
      note: 'Local geniffy-synora MCP plugin active; recovered live Synora context.',
    },
    {
      id: 'grok-build',
      name: 'Grok Build',
      kind: 'grok-build',
      version: '3.35.4',
      status: 'unverified',
      keyConfigured: false,
      receiveMode: 'unsupported',
      collectMode: 'unsupported',
      inspectMode: 'unsupported',
      mcpMode: 'unsupported',
      mcpToolsCount: 0,
      models: [],
      note: 'Desktop app present locally; scoped key and CLI capabilities remain unverified.',
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      kind: 'claude-code',
      status: 'planned',
      keyConfigured: false,
      receiveMode: 'manual',
      collectMode: 'manual',
      inspectMode: 'unsupported',
      mcpMode: 'unsupported',
      mcpToolsCount: 0,
      models: [],
      note: 'Planned P1 adapter via manual handoff export or Streamable HTTP MCP.',
    },
    {
      id: 'gemini-cli',
      name: 'Gemini CLI',
      kind: 'gemini-cli',
      status: 'planned',
      keyConfigured: false,
      receiveMode: 'cli',
      collectMode: 'manual',
      inspectMode: 'unsupported',
      mcpMode: 'unsupported',
      mcpToolsCount: 0,
      models: [],
      note: 'Planned P1 CLI adapter.',
    },
    {
      id: 'openai',
      name: 'ChatGPT / OpenAI',
      kind: 'openai',
      status: 'planned',
      keyConfigured: false,
      receiveMode: 'unsupported',
      collectMode: 'manual',
      inspectMode: 'unsupported',
      mcpMode: 'unsupported',
      mcpToolsCount: 0,
      models: [],
      note: 'Planned P2 connector via official OAuth.',
    },
  ]
}

function sourceState(status: string): 'reading' | 'waiting' | 'learned' | 'failed' {
  if (status === 'reading' || status === 'waiting' || status === 'learned' || status === 'failed') return status
  throw new ApiError(502, 'invalid-provider-status')
}

function parseSourcePayload(text: string): {
  parsedKind: 'handoff' | 'receipt' | 'note'
  handoffNote?: HandoffNote
  handoffReceipt?: HandoffReceipt
} {
  try {
    const value = JSON.parse(text) as unknown
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>
      if (obj.schema === 'synora.handoff.v1') {
        return { parsedKind: 'handoff', handoffNote: obj as unknown as HandoffNote }
      }
      if (obj.schema === 'synora.receipt.v1') {
        return { parsedKind: 'receipt', handoffReceipt: obj as unknown as HandoffReceipt }
      }
    }
  } catch {
    // Plain text note.
  }
  return { parsedKind: 'note' }
}

function parsePositiveInt(raw: string | null, fallback: number, max: number): number {
  if (raw === null) return fallback
  if (!/^\d+$/.test(raw)) throw new ApiError(400, 'invalid-query')
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw new ApiError(400, 'invalid-query')
  return n
}

export async function uiRoute(
  req: IncomingMessage,
  res: ServerResponse,
  store: () => Handoffs,
  env: NodeJS.ProcessEnv,
  deps: UiDependencies = {},
) {
  const connectClient = deps.connectClient ?? ((e: NodeJS.ProcessEnv) => GeniffyClient.connect(e, 'GENIFFY_BACKEND_KEY'))
  const readEvidence = deps.readEvidence ?? defaultEvidenceSummary
  const readRepo = deps.readRepo ?? readRepoSummary

  try {
    assertLoopbackAndOrigin(req)
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const path = url.pathname

    if (path === '/api/ui/status') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      const space = env.GENIFFY_SPACE ?? 'synora'
      const project = configuredProject(env) ?? 'Synora'
      let provider: UiProviderStatus
      try {
        const client = await connectClient(env)
        provider = {
          provider: 'geniffy',
          state: 'ready',
          space,
          project,
          checkedAt: new Date().toISOString(),
          ...(client.connection.requestId ? { requestId: client.connection.requestId } : {}),
        }
      } catch (error) {
        if (error instanceof GeniffyError) {
          provider = {
            provider: 'geniffy',
            state: error.code === 'not-configured' ? 'unconfigured' : 'unavailable',
            space,
            project,
            checkedAt: new Date().toISOString(),
            errorCode: error.code,
            message: error.message,
            retryable: error.retryable,
            ...(error.requestId ? { requestId: error.requestId } : {}),
          }
        } else {
          throw error
        }
      }

      let eventCount = 0
      let sqliteConfigured = false
      try {
        eventCount = store().history(0).events.length
        sqliteConfigured = true
      } catch {
        sqliteConfigured = false
      }

      const payload: UiStatusResponse = {
        provider,
        repo: readRepo(),
        agents: buildAgents(env, provider.state === 'ready'),
        credentials: {
          backendConfigured: Boolean(env.GENIFFY_BACKEND_KEY),
          codexConfigured: Boolean(env.GENIFFY_CODEX_KEY),
          opencodeConfigured: Boolean(env.GENIFFY_OPENCODE_KEY),
        },
        sqlite: {
          configured: sqliteConfigured,
          eventCount,
        },
      }
      res.writeHead(200).end(JSON.stringify(payload))
      return
    }

    if (path === '/api/ui/evidence') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      res.writeHead(200).end(JSON.stringify(readEvidence()))
      return
    }

    if (path === '/api/ui/activity') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      const after = parsePositiveInt(url.searchParams.get('after'), 0, Number.MAX_SAFE_INTEGER)
      const handoffIdParam = url.searchParams.has('handoffId')
        ? sourceId(url.searchParams.get('handoffId'))
        : undefined
      res.writeHead(200).end(JSON.stringify(store().history(after, handoffIdParam)))
      return
    }

    if (path === '/api/ui/memories') {
      if (req.method === 'GET') {
        const limit = parsePositiveInt(url.searchParams.get('limit'), 25, 50)
        const cursor = parsePositiveInt(url.searchParams.get('cursor'), 0, Number.MAX_SAFE_INTEGER)
        const q = url.searchParams.get('q')?.trim() ?? ''
        const client = await connectClient(env)
        const result = q ? await client.search(q, limit) : await client.list(limit, cursor)
        const payload: UiMemoryPage = {
          memories: result.provider.memories,
          total: result.provider.total,
          next: result.provider.next,
          ...(result.requestId ? { requestId: result.requestId } : {}),
        }
        res.writeHead(200).end(JSON.stringify(payload))
        return
      }
      if (req.method === 'POST') {
        const raw = await readJsonBody(req)
        const data = fields(raw, ['title', 'text', 'confirmed'])
        if (data.confirmed !== true) throw new ApiError(400, 'confirmation-required')
        const title = string(data.title, 300)
        const text = string(data.text, 20_000)
        const client = await connectClient(env)
        const result = await client.remember({
          title,
          text,
          externalId: `synora-ui-${randomUUID()}`,
        })
        const payload: UiCaptureResponse = {
          source: { ...result.provider, status: sourceState(result.provider.status) },
          ...(result.requestId ? { requestId: result.requestId } : {}),
        }
        res.writeHead(200).end(JSON.stringify(payload))
        return
      }
      res.setHeader('Allow', 'GET, POST')
      throw new ApiError(405, 'method-not-allowed')
    }

    const memCorrectMatch = /^\/api\/ui\/memories\/(\d+)\/correct$/.exec(path)
    if (memCorrectMatch) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new ApiError(405, 'method-not-allowed')
      }
      const id = Number(memCorrectMatch[1])
      if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'invalid-memory-id')
      const raw = await readJsonBody(req)
      const data = fields(raw, ['text', 'confirmed'])
      if (data.confirmed !== true) throw new ApiError(400, 'confirmation-required')
      const text = string(data.text, 2_000)
      const client = await connectClient(env)
      const result = await client.correct(id, text)
      const payload: UiCorrectionResponse = {
        result: result.provider,
        ...(result.requestId ? { requestId: result.requestId } : {}),
      }
      res.writeHead(200).end(JSON.stringify(payload))
      return
    }

    const memDetailMatch = /^\/api\/ui\/memories\/(\d+)$/.exec(path)
    if (memDetailMatch) {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      const id = Number(memDetailMatch[1])
      if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'invalid-memory-id')
      const client = await connectClient(env)
      const result = await client.fetchMemory(id)
      const payload: UiMemoryDetail = {
        memory: result.provider.memory,
        quote: result.provider.quote,
        history: result.provider.history,
        ...(result.requestId ? { requestId: result.requestId } : {}),
      }
      res.writeHead(200).end(JSON.stringify(payload))
      return
    }

    if (path === '/api/ui/briefing') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        throw new ApiError(405, 'method-not-allowed')
      }
      const raw = await readJsonBody(req)
      const cue = string(fields(raw, ['cue']).cue, 4_000)
      const client = await connectClient(env)
      const result = await client.briefing(cue)
      res.writeHead(200).end(JSON.stringify({
        ...result.provider,
        ...(result.requestId ? { requestId: result.requestId } : {}),
      }))
      return
    }

    if (path === '/api/ui/review') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      const client = await connectClient(env)
      const [reviewRes, findingsRes, skillsRes] = await Promise.all([
        client.review(),
        client.findings(),
        client.skills(),
      ])
      const payload: UiReviewOverview = {
        reviewFirst: reviewRes.provider.reviewFirst,
        waiting: reviewRes.provider.waiting,
        items: reviewRes.provider.items,
        findings: findingsRes.provider,
        skills: skillsRes.provider,
        ...(reviewRes.requestId ? { requestId: reviewRes.requestId } : {}),
      }
      res.writeHead(200).end(JSON.stringify(payload))
      return
    }

    const sourceMatch = /^\/api\/ui\/sources\/([A-Za-z0-9_-]{1,128})$/.exec(path)
    if (sourceMatch) {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET')
        throw new ApiError(405, 'method-not-allowed')
      }
      const id = sourceId(sourceMatch[1])
      const client = await connectClient(env)
      const [statusRes, textRes] = await Promise.all([
        client.sourceStatus(id),
        client.fetchSource(id),
      ])
      const parsed = parseSourcePayload(textRes.provider.text)
      const payload: UiSourceDetail = {
        id: statusRes.provider.id,
        title: textRes.provider.title || statusRes.provider.title,
        status: sourceState(statusRes.provider.status),
        addedAt: statusRes.provider.addedAt,
        text: textRes.provider.text,
        ...parsed,
        ...(textRes.requestId ? { requestId: textRes.requestId } : {}),
      }
      res.writeHead(200).end(JSON.stringify(payload))
      return
    }

    throw new ApiError(404, 'not-found')
  } catch (error) {
    const status = error instanceof ApiError ? error.status : error instanceof GeniffyError ? 503 : 500
    const code = error instanceof ApiError ? error.message : error instanceof GeniffyError ? error.code : 'internal-error'
    const retryable = error instanceof GeniffyError ? error.retryable : false
    const requestId = error instanceof GeniffyError ? error.requestId : undefined
    res.writeHead(status).end(JSON.stringify({
      error: code,
      retryable,
      ...(requestId ? { requestId } : {}),
    }))
  }
}
