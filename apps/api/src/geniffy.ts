import type { IntegrationError, IntegrationErrorCode } from '@synora/contracts'

const ORIGIN = 'https://api.geniffy.com'
const SPACE_NAME = /^[A-Za-z0-9+][A-Za-z0-9._@+-]{0,127}$/
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/
const MAX_RESPONSE_BYTES = 8_000_000

type JsonObject = Record<string, unknown>
type Method = 'GET' | 'POST' | 'PATCH'

export class GeniffyError extends Error implements IntegrationError {
  readonly integration = 'geniffy'
  readonly code: IntegrationErrorCode
  readonly retryable: boolean
  readonly requestId?: string
  readonly httpStatus?: number

  constructor(
    code: IntegrationErrorCode,
    message: string,
    retryable = false,
    requestId?: string,
    httpStatus?: number,
  ) {
    super(message)
    this.name = 'GeniffyError'
    this.code = code
    this.retryable = retryable
    if (requestId !== undefined) this.requestId = requestId
    if (httpStatus !== undefined) this.httpStatus = httpStatus
  }
}

export interface GeniffyResult<T> {
  provider: T
  requestId?: string
}

function object(value: unknown): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new TypeError()
  return value as JsonObject
}

function rows(value: unknown): JsonObject[] {
  if (!Array.isArray(value)) throw new TypeError()
  return value.map(object)
}

function providerString(value: unknown): string {
  if (typeof value !== 'string') throw new TypeError()
  return value
}

function providerInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw new TypeError()
  return value
}

function memory(value: unknown) {
  const row = object(value)
  const source = row.source == null ? null : object(row.source)
  return {
    id: providerInteger(row.id),
    text: providerString(row.text),
    kind: providerString(row.kind),
    status: providerString(row.status),
    saidAt: row.said_at == null ? null : providerString(row.said_at),
    learnedAt: row.learned_at == null ? null : providerString(row.learned_at),
    source: source && {
      id: source.id == null ? null : providerString(source.id),
      title: providerString(source.title),
      kind: providerString(source.kind),
      at: source.at == null ? null : providerString(source.at),
    },
  }
}

function page(value: unknown) {
  const data = object(value)
  return {
    memories: rows(data.memories).map(memory),
    total: providerInteger(data.total),
    next: data.next == null ? null : providerInteger(data.next),
  }
}

function sourceInfo(value: unknown) {
  const row = object(object(value).source)
  const status = row.status
  if (status !== 'reading' && status !== 'waiting' && status !== 'learned' && status !== 'failed') {
    throw new TypeError()
  }
  return {
    id: providerString(row.id),
    title: providerString(row.title),
    status,
    addedAt: row.added_at == null ? null : providerString(row.added_at),
  }
}

function inputText(value: string, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new GeniffyError('invalid-input', `Expected nonempty text of at most ${max} characters.`)
  }
  return value
}

function inputInteger(value: number, min: number, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new GeniffyError('invalid-input', `Expected an integer from ${min} to ${max}.`)
  }
  return value
}

function sourcePath(id: string) {
  if (!/^[A-Za-z0-9_-]{1,300}$/.test(id)) throw new GeniffyError('invalid-input', 'Invalid Geniffy source ID.')
  return `/v1/sources/${id}`
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.body || Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
    await response.body?.cancel()
    throw new TypeError()
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let result = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel()
        throw new TypeError()
      }
      result += decoder.decode(value, { stream: true })
    }
    return JSON.parse(result + decoder.decode()) as unknown
  } finally {
    reader.releaseLock()
  }
}

function responseError(status: number, write: boolean, requestId?: string) {
  if (status === 401 || status === 403) {
    return new GeniffyError('unauthorized', 'Geniffy denied access.', false, requestId, status)
  }
  if (status === 429) return new GeniffyError('rate-limited', 'Geniffy rate limit reached.', true, requestId, status)
  if (status === 405 || status === 501) {
    return new GeniffyError('unsupported', 'This Geniffy operation is unavailable.', false, requestId, status)
  }
  if (write && (status >= 500 || status === 408 || status >= 300 && status < 400)) {
    return new GeniffyError('unknown-outcome', 'Check Geniffy before resubmitting the write.', false, requestId, status)
  }
  if (status === 408 || status === 504) return new GeniffyError('timeout', 'Geniffy timed out.', true, requestId, status)
  if (status >= 500) return new GeniffyError('unavailable', 'Geniffy is unavailable.', true, requestId, status)
  if (status === 400 || status === 422) {
    return new GeniffyError('invalid-input', 'Geniffy rejected the request.', false, requestId, status)
  }
  return new GeniffyError('unavailable', 'Geniffy did not return the requested resource.', false, requestId, status)
}

export function configuredProject(env: NodeJS.ProcessEnv) {
  return env.GENIFFY_PROJECT ?? (env.GENIFFY_SPACE === 'synora' ? 'Synora' : env.GENIFFY_SPACE)
}

export class GeniffyClient {
  readonly connection: GeniffyResult<{ limited: true }>
  readonly #space: string
  readonly #project: string
  readonly #send: ReturnType<typeof createTransport>

  private constructor(
    space: string,
    project: string,
    connection: GeniffyResult<{ limited: true }>,
    send: ReturnType<typeof createTransport>,
  ) {
    this.#space = space
    this.#project = project
    this.connection = connection
    this.#send = send
  }

  static async connect(
    env: NodeJS.ProcessEnv = process.env,
    keyName: 'GENIFFY_BACKEND_KEY' | 'GENIFFY_CODEX_KEY' | 'GENIFFY_OPENCODE_KEY' = 'GENIFFY_BACKEND_KEY',
    { fetcher = fetch, timeoutMs = 8_000 } = {},
  ) {
    const key = env[keyName]
    const space = env.GENIFFY_SPACE
    if (!key || !space) throw new GeniffyError('not-configured', `Set ${keyName} and GENIFFY_SPACE.`)
    const project = configuredProject(env)
    if (!/^gnf_live_[A-Za-z0-9_-]+$/.test(key) || !SPACE_NAME.test(space)) {
      throw new GeniffyError('invalid-input', 'Invalid Geniffy credential or space format.')
    }
    if (!project?.trim() || project.length > 128 || /\p{Cc}/u.test(project)) {
      throw new GeniffyError('invalid-input', 'Invalid Geniffy project label.')
    }
    const send = createTransport(fetcher, key, space, inputInteger(timeoutMs, 1, 60_000))
    const connection = await send('GET', '/v1/me', (value) => {
      if (object(value).limited !== true) {
        throw new GeniffyError('unauthorized', 'Geniffy must confirm a space-limited credential.')
      }
      return { limited: true as const }
    })
    // Verify that the limited key works in the named data plane before allowing writes.
    await send('GET', '/v1/memories?limit=1', page)
    return new GeniffyClient(space, project, connection, send)
  }

  async verifyScopeIsolation() {
    // A read with an explicit alternate space must fail. It never creates that space.
    const alternate = this.#space === 'synora-scope-control' ? 'synora-scope-control-2' : 'synora-scope-control'
    try {
      await this.#send('GET', `/v1/memories?limit=1&space=${alternate}`, () => undefined)
    } catch (error) {
      if (error instanceof GeniffyError && error.httpStatus === 403) return { denied: true, requestId: error.requestId }
      throw error
    }
    throw new GeniffyError('unauthorized', 'The alternate-space read was not denied.')
  }

  briefing(cue: string) {
    return this.#send('POST', '/v1/briefing', (value) => {
      const data = object(value)
      return {
        briefing: providerString(data.briefing),
        memories: rows(data.memories).map(memory),
        lessons: rows(data.lessons),
        attempts: rows(data.attempts ?? []),
      }
    }, { cue: inputText(cue, 4_000), project: this.#project })
  }

  search(query: string, limit = 10) {
    return this.#send('POST', '/v1/search', (value) => {
      const data = object(value)
      return { ...page(data), saved: rows(data.saved ?? []), lessons: rows(data.lessons ?? []) }
    }, { q: inputText(query, 2_000), limit: inputInteger(limit, 1, 50) })
  }

  list(limit = 20, cursor = 0) {
    return this.#send('GET', `/v1/memories?limit=${inputInteger(limit, 1, 200)}&cursor=${inputInteger(cursor, 0)}`, page)
  }

  fetchMemory(id: number) {
    return this.#send('GET', `/v1/memories/${inputInteger(id, 1)}`, (value) => {
      const data = object(value)
      const entry = object(data.memory)
      return { memory: memory(entry), quote: entry.quote == null ? null : providerString(entry.quote), history: rows(data.history) }
    })
  }

  sourceStatus(id: string) {
    return this.#send('GET', sourcePath(id), sourceInfo)
  }

  fetchSource(id: string, offset = 0, limit = 20_000) {
    const path = `${sourcePath(id)}/text?offset=${inputInteger(offset, 0)}&limit=${inputInteger(limit, 1, 100_000)}`
    return this.#send('GET', path, (value) => {
      const data = object(value)
      return {
        id: providerString(data.id),
        title: providerString(data.title),
        text: providerString(data.text),
        next: data.next == null ? null : providerInteger(data.next),
      }
    })
  }

  remember(note: { text: string; title: string; externalId: string }) {
    return this.#send('POST', '/v1/memories', sourceInfo, {
      text: inputText(note.text, 20_000),
      title: inputText(note.title, 300),
      external_id: inputText(note.externalId, 300),
      labels: { project: this.#project },
    }, true)
  }

  correct(id: number, text: string) {
    return this.#send('PATCH', `/v1/memories/${inputInteger(id, 1)}`, object, {
      text: inputText(text, 2_000),
    }, true)
  }

  skills() {
    return this.#send('GET', this.projectPath('skills'), (value) => rows(object(value).skills))
  }

  sessions() {
    return this.#send('GET', this.projectPath('sessions'), (value) => rows(object(value).sessions))
  }

  review() {
    return this.#send('GET', this.projectPath('review'), (value) => {
      const data = object(value)
      if (typeof data.review_first !== 'boolean') throw new TypeError()
      return { items: rows(data.items), reviewFirst: data.review_first, waiting: providerInteger(data.waiting) }
    })
  }

  findings() {
    return this.#send('GET', this.projectPath('findings'), (value) => rows(object(value).findings))
  }

  private projectPath(resource: 'skills' | 'sessions' | 'review' | 'findings') {
    return `/v1/${resource}?${new URLSearchParams({ project: this.#project, limit: '20' })}`
  }
}

function createTransport(fetcher: typeof fetch, key: string, space: string, timeoutMs: number) {
  return async function send<T>(
    method: Method,
    path: string,
    decode: (value: unknown) => T,
    body?: JsonObject,
    write = false,
  ): Promise<GeniffyResult<T>> {
    const signal = AbortSignal.timeout(timeoutMs)
    let requestId: string | undefined
    let httpStatus: number | undefined
    try {
      const response = await fetcher(ORIGIN + path, {
        method,
        signal,
        redirect: 'manual',
        headers: {
          Authorization: `Bearer ${key}`,
          'X-Geniffy-Space': space,
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : null,
      })
      httpStatus = response.status
      const header = response.headers.get('x-request-id')
      if (header && REQUEST_ID.test(header) && !header.includes(key)) requestId = header
      if (!response.ok) {
        await response.body?.cancel()
        throw responseError(response.status, write, requestId)
      }
      const provider = decode(await readJson(response))
      return requestId === undefined ? { provider } : { provider, requestId }
    } catch (error) {
      if (error instanceof GeniffyError) {
        throw new GeniffyError(error.code, error.message, error.retryable, requestId, httpStatus)
      }
      if (write) {
        throw new GeniffyError('unknown-outcome', 'Check Geniffy before resubmitting the write.', false, requestId, httpStatus)
      }
      if (signal.aborted) throw new GeniffyError('timeout', 'Geniffy timed out.', true, requestId, httpStatus)
      if (httpStatus === undefined) throw new GeniffyError('unavailable', 'Geniffy could not be reached.', true)
      throw new GeniffyError('invalid-response', 'Geniffy returned an invalid response.', false, requestId, httpStatus)
    }
  }
}
