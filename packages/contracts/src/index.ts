/** Synora domain contracts. Provider payloads require explicit mapping at the boundary. */
export type Timestamp = string // UTC ISO 8601
export type ProjectId = string
export type AgentId = string
export type SessionId = string
export type TaskId = string
export type MemoryId = string

export interface Project {
  id: ProjectId
  name: string
  repository?: { owner: string; name: string; defaultBranch?: string }
  createdAt: Timestamp
}

export type IntegrationMode = 'native' | 'cli' | 'manual' | 'unsupported'
export type CapabilityVerification = 'untested' | 'verified' | 'unavailable'

export interface AgentCapability {
  mode: IntegrationMode
  verification: CapabilityVerification
  checkedAt?: Timestamp
  detail?: string
}

export interface AgentCapabilities {
  receiveContext: AgentCapability
  collectContext: AgentCapability
  inspectSession: AgentCapability
  connectMcp: AgentCapability
}

export interface Agent {
  id: AgentId
  name: string
  kind: 'codex' | 'antigravity' | 'grok-build' | 'opencode' | 'other'
  capabilities: AgentCapabilities
}

export interface AgentSession {
  id: SessionId
  projectId: ProjectId
  agentId: AgentId
  taskId: TaskId
  status: 'active' | 'completed' | 'interrupted'
  startedAt: Timestamp
  endedAt?: Timestamp
}

export interface Task {
  id: TaskId
  projectId: ProjectId
  title: string
  description: string
  status: 'open' | 'in-progress' | 'blocked' | 'done'
  updatedAt: Timestamp
}

export type MemoryCategory =
  | 'successful-solution'
  | 'failed-attempt'
  | 'architectural-decision'
  | 'project-progress'
  | 'handoff'
  | 'project-fact'

export interface MemoryProvenance {
  capture: 'automatic' | 'manual'
  capturedAt: Timestamp
  authorId?: string
  agentId?: AgentId
  sessionId?: SessionId
  sourceRef?: string
  commitSha?: string
}

export interface MemoryRecord {
  id: MemoryId
  projectId: ProjectId
  taskId?: TaskId
  category: MemoryCategory
  summary: string
  provenance: MemoryProvenance
  status: 'current' | 'corrected' | 'retired'
  updatedAt: Timestamp
}

export interface MemoryReview {
  id: string
  projectId: ProjectId
  target: { kind: 'memory' | 'learned-skill' | 'learned-rule'; id: string }
  decision: 'approved' | 'rejected'
  reviewerId: string
  reviewedAt: Timestamp
  reason?: string
}

export interface MemoryCorrection {
  id: string
  projectId: ProjectId
  originalMemoryId: MemoryId
  replacementMemoryId?: MemoryId
  correctedBy: string
  reason: string
  correctedAt: Timestamp
}

export interface ContextPackage {
  version: 1
  projectId: ProjectId
  taskId: TaskId
  cue: string
  done: string[]
  next: string[]
  broken: string[]
  memoryIds: MemoryId[]
  createdAt: Timestamp
}

export interface ContextHandoff {
  id: string
  projectId: ProjectId
  sourceSessionId: SessionId
  targetAgentId?: AgentId
  targetSessionId?: SessionId
  context: ContextPackage
  state: 'prepared' | 'delivered' | 'acknowledged' | 'failed'
  updatedAt: Timestamp
}

export interface RetrievalResult {
  projectId: ProjectId
  cue: string
  strategy: 'briefing' | 'search'
  summary?: string
  hits: Array<{ memory: MemoryRecord; relevance?: number }>
  retrievedAt: Timestamp
}

export type IntegrationErrorCode =
  | 'invalid-input'
  | 'not-configured'
  | 'unauthorized'
  | 'unsupported'
  | 'rate-limited'
  | 'timeout'
  | 'unavailable'
  | 'invalid-response'
  | 'unknown-outcome'

export interface IntegrationError {
  integration: 'geniffy' | 'agent' | 'github' | 'mcp'
  code: IntegrationErrorCode
  message: string
  requestId?: string
  retryable: boolean
}

export type ProviderStatus = {
  provider: 'geniffy'
  state: 'unconfigured'
} | {
  provider: 'geniffy'
  state: 'ready' | 'degraded' | 'unavailable'
  checkedAt: Timestamp
  error?: IntegrationError
}

export type ActivityType =
  | 'session.started'
  | 'session.ended'
  | 'memory.captured'
  | 'memory.retrieved'
  | 'memory.reviewed'
  | 'memory.corrected'
  | 'handoff.prepared'
  | 'handoff.delivered'
  | 'handoff.acknowledged'
  | 'integration.failed'

export interface ActivityEvent {
  id: string
  projectId: ProjectId
  type: ActivityType
  occurredAt: Timestamp
  sessionId?: SessionId
  taskId?: TaskId
  subjectId?: string
  requestId?: string
}

export interface BaselineComparisonResult {
  projectId: ProjectId
  taskId: TaskId
  metric: 'steps' | 'seconds' | 'tokens'
  withoutMemory: { value: number; evidenceRef: string }
  withMemory: { value: number; evidenceRef: string }
  conditions: string
  measuredAt: Timestamp
}

export const HEALTH_PATH = '/api/health'
export const DEFAULT_API_PORT = 4310

export interface HealthResponse {
  service: 'synora-api'
  status: 'ok'
  provider: { name: 'geniffy'; status: 'not-integrated' }
}

export function isHealthResponse(value: unknown): value is HealthResponse {
  return typeof value === 'object' && value !== null
    && 'service' in value && value.service === 'synora-api'
    && 'status' in value && value.status === 'ok'
    && 'provider' in value && typeof value.provider === 'object' && value.provider !== null
    && 'name' in value.provider && value.provider.name === 'geniffy'
    && 'status' in value.provider && value.provider.status === 'not-integrated'
}

export function parseApiPort(value: string | undefined): number {
  if (value === undefined) return DEFAULT_API_PORT
  const port = Number(value)
  if (!/^\d+$/.test(value) || port < 1 || port > 65_535) {
    throw new Error('SYNORA_API_PORT must be an integer from 1 to 65535')
  }
  return port
}

/** Explicit agent-authored Geniffy sources used by the Phase 03 local API. */
export type HandoffAgent = 'codex' | 'opencode'
export type HandoffState = 'pending' | 'retrieved' | 'acknowledged' | 'completed' | 'failed'

export interface HandoffNote {
  schema: 'synora.handoff.v1'
  from: HandoffAgent
  to: HandoffAgent
  model: string
  task: string
  context: string
  verifiedSolutions: string[]
  failedAttempts: string[]
  continuation: string[]
}

export interface HandoffReceipt {
  schema: 'synora.receipt.v1'
  handoffId: string
  state: 'acknowledged' | 'completed' | 'failed'
  agent: HandoffAgent
  model: string
  detail: string
}

export interface SourceRequest { sourceId: string }
export interface RetrieveRequest { model: string }
export interface HandoffActivity {
  sequence: number
  recipient: HandoffAgent
  handoffId: string
  sourceId: string
  task: string
  agent: HandoffAgent
  model: string
  state: HandoffState
  occurredAt: Timestamp
}
export interface HandoffResponse { event: HandoffActivity }
export interface RetrievedHandoff extends HandoffResponse { context: HandoffNote }
export interface HandoffHistory { events: HandoffActivity[]; nextAfter: number | null }
export interface HandoffApiError { error: string }
