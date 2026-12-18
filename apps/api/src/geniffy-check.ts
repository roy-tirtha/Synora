import { GeniffyClient, GeniffyError } from './geniffy.ts'

const keyNames = {
  backend: 'GENIFFY_BACKEND_KEY',
  codex: 'GENIFFY_CODEX_KEY',
  opencode: 'GENIFFY_OPENCODE_KEY',
} as const

const mode = process.argv[2] ?? 'backend'

async function check() {
  if (mode !== 'backend' && mode !== 'codex' && mode !== 'opencode') {
    throw new GeniffyError('invalid-input', 'Use backend, codex, or opencode.')
  }

  const client = await GeniffyClient.connect(process.env, keyNames[mode])
  console.log(JSON.stringify({ mode, operation: 'connect', ...client.connection }))
  const isolation = await client.verifyScopeIsolation()
  console.log(JSON.stringify({ mode, operation: 'scope-isolation', ...isolation }))

  const checks = {
    briefing: async () => {
      const { provider, requestId } = await client.briefing('Synora Phase 02 checkpoint and previous integration attempts')
      return { memories: provider.memories.length, requestId }
    },
    search: async () => {
      const { provider, requestId } = await client.search('Synora Phase 02 previous attempts')
      return { memories: provider.memories.length, saved: provider.saved.length, requestId }
    },
    listAndFetch: async () => {
      const list = await client.list(1)
      const first = list.provider.memories[0]
      if (first === undefined) return { listRequestId: list.requestId, fetch: 'no-memory-to-fetch' }
      const detail = await client.fetchMemory(first.id)
      return { listRequestId: list.requestId, fetchRequestId: detail.requestId, hasSource: Boolean(detail.provider.memory.source) }
    },
    skills: async () => {
      const { provider, requestId } = await client.skills()
      return { items: provider.length, requestId }
    },
    sessions: async () => {
      const { provider, requestId } = await client.sessions()
      return { items: provider.length, requestId }
    },
    review: async () => {
      const { provider, requestId } = await client.review()
      return { items: provider.items.length, waiting: provider.waiting, reviewFirst: provider.reviewFirst, requestId }
    },
    findings: async () => {
      const { provider, requestId } = await client.findings()
      return { items: provider.length, requestId }
    },
  }

  for (const [operation, run] of Object.entries(checks)) {
    try {
      console.log(JSON.stringify({ mode, operation, status: 'ok', ...await run() }))
    } catch (error) {
      reportFailure(error, operation)
    }
  }
}

function reportFailure(error: unknown, operation: string) {
  const safe = error instanceof GeniffyError
    ? { code: error.code, httpStatus: error.httpStatus, requestId: error.requestId }
    : { code: 'unexpected' }
  console.error(JSON.stringify({ operation, status: 'failed', ...safe }))
  process.exitCode = 1
}

await check().catch((error: unknown) => reportFailure(error, 'verify-connection'))
