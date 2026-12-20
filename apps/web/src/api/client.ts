import {
  HEALTH_PATH,
  isHealthResponse,
  type HandoffHistory,
  type HealthResponse,
  type UiBriefingResponse,
  type UiCaptureResponse,
  type UiCorrectMemoryRequest,
  type UiCorrectionResponse,
  type UiEvidenceSummary,
  type UiMemoryDetail,
  type UiMemoryPage,
  type UiNoteCaptureRequest,
  type UiReviewOverview,
  type UiSourceDetail,
  type UiStatusResponse,
} from '@synora/contracts'

const DEFAULT_TIMEOUT_MS = 10_000

export class ApiClientError extends Error {
  readonly code: string
  readonly retryable: boolean
  readonly requestId: string | undefined
  readonly httpStatus: number

  constructor(
    message: string,
    opts: {
      code: string
      retryable?: boolean | undefined
      requestId?: string | undefined
      httpStatus: number
    },
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.code = opts.code
    this.retryable = opts.retryable ?? false
    this.requestId = opts.requestId
    this.httpStatus = opts.httpStatus
  }
}

interface ErrorPayload {
  error?: unknown
  message?: unknown
  retryable?: unknown
  requestId?: unknown
}

function asErrorPayload(value: unknown): ErrorPayload {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as ErrorPayload
  }
  return {}
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal

  const headers = new Headers(init.headers)
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(path, { ...init, headers, signal })
  } catch (error) {
    const isAbort = error instanceof DOMException && error.name === 'AbortError'
    const isTimeout = error instanceof DOMException && error.name === 'TimeoutError'
    throw new ApiClientError(
      isTimeout
        ? 'Request timed out waiting for the Synora API.'
        : isAbort
          ? 'Request was aborted.'
          : 'Unable to reach the local Synora API.',
      {
        code: isTimeout ? 'timeout' : isAbort ? 'aborted' : 'network-error',
        retryable: !isAbort,
        httpStatus: 0,
      },
    )
  }

  let parsed: unknown = null
  const text = await response.text()
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      if (!response.ok) {
        throw new ApiClientError(`HTTP ${response.status} from ${path}`, {
          code: 'http-error',
          retryable: response.status >= 500,
          httpStatus: response.status,
        })
      }
      throw new ApiClientError(`Invalid JSON received from ${path}`, {
        code: 'invalid-response',
        retryable: false,
        httpStatus: response.status,
      })
    }
  }

  if (!response.ok) {
    const err = asErrorPayload(parsed)
    const code = typeof err.error === 'string' && err.error.length > 0
      ? err.error
      : `http-${response.status}`
    const message = typeof err.message === 'string' && err.message.length > 0
      ? err.message
      : `Synora API returned ${code} (HTTP ${response.status})`
    const retryable = typeof err.retryable === 'boolean'
      ? err.retryable
      : response.status === 429 || response.status >= 500
    const requestId = typeof err.requestId === 'string' && err.requestId.length > 0
      ? err.requestId
      : undefined
    throw new ApiClientError(message, {
      code,
      retryable,
      requestId,
      httpStatus: response.status,
    })
  }

  return parsed as T
}

export const synoraApi = {
  async fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
    const payload = await requestJson<unknown>(
      HEALTH_PATH,
      signal ? { method: 'GET', signal } : { method: 'GET' },
      5_000,
    )
    if (!isHealthResponse(payload)) {
      throw new ApiClientError('Unexpected health payload from Synora API.', {
        code: 'invalid-response',
        retryable: false,
        httpStatus: 200,
      })
    }
    return payload
  },

  fetchStatus(signal?: AbortSignal): Promise<UiStatusResponse> {
    return requestJson<UiStatusResponse>(
      '/api/ui/status',
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  fetchMemories(q?: string, limit?: number, cursor?: number, signal?: AbortSignal): Promise<UiMemoryPage> {
    const params = new URLSearchParams()
    if (q !== undefined && q.trim() !== '') params.set('q', q.trim())
    if (limit !== undefined) params.set('limit', String(limit))
    if (cursor !== undefined) params.set('cursor', String(cursor))
    const qs = params.toString()
    const path = qs ? `/api/ui/memories?${qs}` : '/api/ui/memories'
    return requestJson<UiMemoryPage>(
      path,
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  fetchMemoryDetail(id: number | string, signal?: AbortSignal): Promise<UiMemoryDetail> {
    return requestJson<UiMemoryDetail>(
      `/api/ui/memories/${encodeURIComponent(String(id))}`,
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  runBriefing(cue: string, signal?: AbortSignal): Promise<UiBriefingResponse> {
    return requestJson<UiBriefingResponse>('/api/ui/briefing', {
      method: 'POST',
      body: JSON.stringify({ cue }),
      ...(signal ? { signal } : {}),
    })
  },

  captureMemory(body: UiNoteCaptureRequest, signal?: AbortSignal): Promise<UiCaptureResponse> {
    return requestJson<UiCaptureResponse>('/api/ui/memories', {
      method: 'POST',
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    })
  },

  correctMemory(
    id: number | string,
    body: UiCorrectMemoryRequest,
    signal?: AbortSignal,
  ): Promise<UiCorrectionResponse> {
    return requestJson<UiCorrectionResponse>(
      `/api/ui/memories/${encodeURIComponent(String(id))}/correct`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        ...(signal ? { signal } : {}),
      },
    )
  },

  fetchReview(signal?: AbortSignal): Promise<UiReviewOverview> {
    return requestJson<UiReviewOverview>(
      '/api/ui/review',
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  fetchActivity(after?: number, handoffId?: string, signal?: AbortSignal): Promise<HandoffHistory> {
    const params = new URLSearchParams()
    if (after !== undefined) params.set('after', String(after))
    if (handoffId !== undefined && handoffId.trim() !== '') params.set('handoffId', handoffId.trim())
    const qs = params.toString()
    const path = qs ? `/api/ui/activity?${qs}` : '/api/ui/activity'
    return requestJson<HandoffHistory>(
      path,
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  fetchSource(id: string, signal?: AbortSignal): Promise<UiSourceDetail> {
    return requestJson<UiSourceDetail>(
      `/api/ui/sources/${encodeURIComponent(id)}`,
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },

  fetchEvidence(signal?: AbortSignal): Promise<UiEvidenceSummary> {
    return requestJson<UiEvidenceSummary>(
      '/api/ui/evidence',
      signal ? { method: 'GET', signal } : { method: 'GET' },
    )
  },
}
