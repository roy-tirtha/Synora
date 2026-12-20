import { useCallback, useEffect, useState } from 'react'
import type {
  HandoffActivity,
  UiEvidenceSummary,
  UiStatusResponse,
} from '@synora/contracts'
import { ApiClientError, synoraApi } from '../api/client'
import type { IconName } from '../components/Icons'

export type PageId =
  | 'workspace'
  | 'memory'
  | 'agents'
  | 'tasks'
  | 'handoffs'
  | 'review'
  | 'activity'
  | 'settings'

export type ProvenanceKey =
  | 'liveVerified'
  | 'recordedGenuine'
  | 'simulatedDemo'
  | 'unavailablePlanned'

export interface DemoStep {
  step: number
  id: string
  title: string
  summary: string
  provenance: ProvenanceKey
  activeNodes: string[]
  activeWires: string[]
  pulseNodes: string[]
  whatChanged: string[]
  rawJson: Record<string, unknown>
}

export interface DemoMemory {
  id: number
  category: 'rule' | 'solution' | 'failed' | 'skill' | 'progress' | 'corrected'
  status: 'current' | 'learned' | 'struck'
  title: string
  text: string
  source: string
  replaces?: number | undefined
  replacedBy?: number[] | undefined
  learnedAt: string
}

export interface DemoAgent {
  id: string
  name: string
  version: string
  icon: IconName
  tone: 'teal' | 'amber' | 'coral' | 'muted'
  status: string
  receiveMode: string
  collectMode: string
  mcpTools: number
  models: string[]
  defaultModel: string
  account: string
  note: string
  provenance: ProvenanceKey
}

export interface DemoTaskPreset {
  id: string
  title: string
  status: string
  cue: string
  agent: 'codex' | 'opencode' | 'antigravity'
  model: string
  outcome: string
}

export interface DemoHandoffRecord {
  handoffId: string
  shortId: string
  receiptSourceId?: string | undefined
  schema: string
  task: string
  from: string
  to: string
  model: string
  commit?: string | undefined
  state: 'pending' | 'completed'
  sequence: number
  occurredAt: string
  acknowledgementSource: string | null
  checkpointSource?: string | undefined
  digestSha256: string
  context: string
  verifiedSolutions: string[]
  failedAttempts: string[]
  continuation: string[]
}

export interface DemoTimelineEvent {
  id: string
  seq: string
  lane: 'Codex' | 'OpenCode' | 'Geniffy' | 'Local Store'
  col: 't0' | 't1' | 't2' | 't3' | 't4'
  badge: string
  tone: 'teal' | 'coral' | 'amber' | 'ink'
  title: string
  utc: string
  provenance: ProvenanceKey
  summary: string
  origin: string
  raw: Record<string, unknown>
}

export interface DemoIntegrationDrawer {
  id: string
  title: string
  icon: IconName
  badge: string
  tone: 'teal' | 'ink' | 'amber'
  summary: string
  items: Array<{ k: string; v: string }>
}

export const DEMO_DATA = {
  provenanceLabels: {
    liveVerified: 'Live Verified',
    recordedGenuine: 'Recorded',
    simulatedDemo: 'Simulation',
    unavailablePlanned: 'Planned',
  } as const satisfies Record<ProvenanceKey, string>,

  workspace: {
    space: 'synora',
    project: 'Synora',
    repo: 'roy-tirtha/Synora',
    branch: 'main',
    headCommit: 'a90264e',
    apiHost: '127.0.0.1:4310',
    healthEndpoint: '/api/health',
    healthProviderStatus: 'not-integrated',
    sqlitePath: '.synora/e19a92ec….sqlite',
    altSpaceBlockedStatus: 403,
    scopedKeysCount: 3,
    mcpToolsCount: 15,
    unitTestsPassing: 43,
    gitleaksFindings: 0,
    npmAuditVulns: 0,
  },

  credentials: [
    { envVar: 'GENIFFY_BACKEND_KEY', scope: 'synora / Synora', configured: true, limited: true, exposedInBrowser: false },
    { envVar: 'GENIFFY_CODEX_KEY', scope: 'codex actor', configured: true, limited: true, exposedInBrowser: false },
    { envVar: 'GENIFFY_OPENCODE_KEY', scope: 'opencode actor', configured: true, limited: true, exposedInBrowser: false },
  ],

  memoryStats: {
    total: 67,
    struck: 1,
    learnedSources: 5,
    searchRequestId: 'ced80489-73ae-4aab-b9fb-547e47411438',
  },

  correction: {
    oldId: 41895,
    oldStatus: 'struck',
    oldSource: 'caea17ac…',
    oldText: 'At revision 8811ac3, retry selector used truthiness fallback so explicit zero selected 1000 ms.',
    newIds: [42760, 42761],
    newStatus: 'current',
    correctionSource: '43f72a2dc18e4fd08f69ffef67e31893',
    requestId: '91357240-4e20-4b2a-8d06-623b5c102ea3',
    correctedAt: '2026-12-19T17:25:25Z',
  },

  opencodeModels: [
    { model: 'opencode/flint-40b-free', status: 'blocked', errorCode: 'provider.no-route', toolCalls: 0, note: 'No provider route available during Phase 03 resume' },
    { model: 'opencode/big-pickle', status: 'blocked', errorCode: 'HTTP 429 provider.free-limit', toolCalls: 0, note: 'Rate-limited before any tool execution' },
    { model: 'opencode/deepseek-v4.1-flash-free', status: 'blocked', errorCode: 'HTTP 429 provider.free-limit', toolCalls: 0, note: 'Succeeded 5/5 in Phase 02; rate-limited on Phase 03 resume' },
  ],

  demoSteps: [
    {
      step: 1,
      id: 'submit-task',
      title: 'Submit Task to Synora',
      summary: 'A developer submits the retry-delay zero-guard task to the Synora workbench, targeting project space synora.',
      provenance: 'simulatedDemo',
      activeNodes: ['codex', 'brain'],
      activeWires: ['w-codex-brain'],
      pulseNodes: ['brain'],
      whatChanged: [
        'Task cue parsed: "preserve explicit 0 ms retry delay"',
        'Project scope locked to synora / Synora (alt-space 403 isolated)',
      ],
      rawJson: { step: 1, action: 'submit_task', cue: 'retry delay zero safe integer guard', space: 'synora', project: 'Synora' },
    },
    {
      step: 2,
      id: 'retrieve-memory',
      title: 'Retrieve Shared Memory',
      summary: 'Main Brain queries Geniffy Vault for prior solutions, rules, and learned skill #3138 before any code edit begins.',
      provenance: 'liveVerified',
      activeNodes: ['brain', 'vault'],
      activeWires: ['w-brain-vault'],
      pulseNodes: ['vault'],
      whatChanged: [
        'Geniffy briefing returned 67 space memories & 5 learned sources',
        'Recalled Skill #3138 and verified safe-int solution (5/5)',
      ],
      rawJson: { step: 2, endpoint: 'POST /v1/briefing', skillId: 3138, searchRequestId: 'ced80489-73ae-4aab-b9fb-547e47411438' },
    },
    {
      step: 3,
      id: 'spot-dead-ends',
      title: 'Spot 2 Failed Approaches',
      summary: 'Shared memory flags two prior 3/5 dead ends (nullish-only fallback and Number coercion + Math.max clamping) so agents skip them.',
      provenance: 'liveVerified',
      activeNodes: ['vault', 'pkg'],
      activeWires: ['w-vault-pkg'],
      pulseNodes: ['vault'],
      whatChanged: [
        'Dead end #1 flagged: ?? nullish-only fallback (3/5 pass)',
        'Dead end #2 flagged: Number() + Math.max clamping (3/5 pass)',
      ],
      rawJson: { step: 3, memoryId: 44369, deadEndsFlagged: 2, source: '3ab43137d5c04e6dbb358916b5d9c98c' },
    },
    {
      step: 4,
      id: 'assemble-package',
      title: 'Assemble Context Package',
      summary: 'Synora wraps the verified 5/5 guard, both dead ends, and continuation instructions into handoff package f91d6c86….',
      provenance: 'liveVerified',
      activeNodes: ['brain', 'pkg', 'sqlite'],
      activeWires: ['w-brain-pkg', 'w-pkg-sqlite'],
      pulseNodes: ['pkg'],
      whatChanged: [
        'Package f91d6c86… persisted under schema synora.handoff.v1',
        'SQLite recorded pending event #1 with SHA-256 digest verification',
      ],
      rawJson: { step: 4, handoffId: 'f91d6c863b4947b3a7c31eefd8e14beb', schema: 'synora.handoff.v1', sqliteSeq: 1 },
    },
    {
      step: 5,
      id: 'assign-opencode',
      title: 'Assign OpenCode Recipient',
      summary: 'Package f91d6c86… is addressed from Codex 0.179.0 to OpenCode 2.4.2 with 15 native Geniffy MCP tools ready.',
      provenance: 'liveVerified',
      activeNodes: ['pkg', 'opencode', 'mcp'],
      activeWires: ['w-pkg-opencode', 'w-opencode-mcp'],
      pulseNodes: ['opencode'],
      whatChanged: [
        'Recipient locked: opencode (403 wrong-recipient guard on API)',
        'OpenCode native MCP connection verified with 15 tools',
      ],
      rawJson: { step: 5, from: 'codex', to: 'opencode', mcpTools: 15, state: 'pending' },
    },
    {
      step: 6,
      id: 'hit-429-limit',
      title: 'Hit 429 Provider Limit',
      summary: 'OpenCode exhausts free-tier routing: flint-40b-free returns no-route and big-pickle / deepseek return HTTP 429 before any tool call.',
      provenance: 'liveVerified',
      activeNodes: ['opencode', 'pkg'],
      activeWires: ['w-pkg-opencode'],
      pulseNodes: ['opencode'],
      whatChanged: [
        'flint-40b-free -> provider.no-route (0 calls)',
        'big-pickle & deepseek -> HTTP 429 free-limit (handoff remains pending)',
      ],
      rawJson: { step: 6, errors: ['provider.no-route', 'HTTP 429 provider.free-limit'], acknowledgementSource: null },
    },
    {
      step: 7,
      id: 'continuation-reroute',
      title: 'Context-Preserving Continuation',
      summary: 'Simulation preview: Synora reroutes the intact context package f91d6c86… to an authorized available agent without losing progress or inventing balances.',
      provenance: 'simulatedDemo',
      activeNodes: ['pkg', 'brain', 'antigravity', 'mcp'],
      activeWires: ['w-brain-pkg', 'w-pkg-antigravity', 'w-antigravity-mcp'],
      pulseNodes: ['antigravity', 'pkg'],
      whatChanged: [
        'Context package f91d6c86… transferred intact with 2 dead-end guards',
        'Zero fabricated quota percentages or reset timers',
      ],
      rawJson: { step: 7, mode: 'simulation', preservedPackage: 'f91d6c863b4947b3a7c31eefd8e14beb', fallbackTarget: 'antigravity' },
    },
    {
      step: 8,
      id: 'record-outcome',
      title: 'Record Verified Outcome',
      summary: 'Simulation preview of Phase 03 completion: agent posts a SHA-256 verified receipt transitioning SQLite from pending to completed.',
      provenance: 'simulatedDemo',
      activeNodes: ['antigravity', 'sqlite', 'github'],
      activeWires: ['w-pkg-sqlite', 'w-brain-github'],
      pulseNodes: ['sqlite'],
      whatChanged: [
        'State machine transition: pending -> retrieved -> acknowledged -> completed',
        'Idempotent replay returns 200; conflicting receipt blocked with 409',
      ],
      rawJson: { step: 8, mode: 'simulation', transition: 'pending -> retrieved -> acknowledged -> completed', refReceipt: 'ada015c6…' },
    },
    {
      step: 9,
      id: 'human-correction',
      title: 'Human Memory Correction',
      summary: 'Human gate & correction audit: PATCH /v1/memories/41895 strikes the stale 1000 ms memory and activates #42760 & #42761.',
      provenance: 'liveVerified',
      activeNodes: ['gate', 'vault'],
      activeWires: ['w-vault-gate'],
      pulseNodes: ['gate'],
      whatChanged: [
        'Memory #41895 marked struck (source caea17ac… retired)',
        'Memories #42760 & #42761 active via correction source 43f72a2d…',
      ],
      rawJson: { step: 9, requestId: '91357240-4e20-4b2a-8d06-623b5c102ea3', oldId: 41895, newIds: [42760, 42761], reviewFirst: false },
    },
    {
      step: 10,
      id: 'compare-benchmark',
      title: 'Compare Memory-ON vs OFF',
      summary: 'Archived Phase 02 benchmark: 13.39 s (4 steps / 4 calls) OFF vs 20.12 s (6 steps / 7 calls) ON — both 5/5, with 2 dead ends recovered.',
      provenance: 'recordedGenuine',
      activeNodes: ['brain', 'vault', 'sqlite', 'github'],
      activeWires: ['w-brain-vault', 'w-pkg-sqlite'],
      pulseNodes: ['brain', 'vault'],
      whatChanged: [
        'Tests passed: 5/5 OFF and 5/5 ON (no wall-time savings on small fixture)',
        'Context recovered: source 3ab43137… + 2 dead ends avoided vs 0 OFF',
      ],
      rawJson: { step: 10, fixture: 'phase-02-handoff.json', off: { sec: 13.39, steps: 4, calls: 4, pass: '5/5' }, on: { sec: 20.12, steps: 6, calls: 7, pass: '5/5' } },
    },
  ] satisfies DemoStep[],

  memories: [
    {
      id: 42760,
      category: 'rule',
      status: 'current',
      title: 'Explicit zero retry delay stays 0 ms',
      text: 'Explicit zero retry delay stays 0 ms; 1000 ms default applies only to invalid or absent input.',
      source: '43f72a2dc18e4fd08f69ffef67e31893',
      replaces: 41895,
      learnedAt: '2026-12-19T17:26:09Z',
    },
    {
      id: 42761,
      category: 'rule',
      status: 'current',
      title: 'Fallback 1000 ms restricted to invalid input',
      text: 'Apply 1000 ms default delay only when retryAfterMs is absent, NaN, negative, or non-integer.',
      source: '43f72a2dc18e4fd08f69ffef67e31893',
      replaces: 41895,
      learnedAt: '2026-12-19T17:26:09Z',
    },
    {
      id: 44368,
      category: 'solution',
      status: 'current',
      title: 'Nonnegative safe-integer guard (5/5)',
      text: 'Number.isSafeInteger(retryAfterMs) && retryAfterMs >= 0 preserved explicit zero and passed 5/5 TAP checks.',
      source: 'f91d6c863b4947b3a7c31eefd8e14beb',
      learnedAt: '2026-12-20T08:01:00Z',
    },
    {
      id: 44369,
      category: 'failed',
      status: 'current',
      title: 'Avoid nullish fallback & Number/clamp (3/5)',
      text: 'Nullish-only check (??) and Number() coercion + Math.max clamping each passed only 3/5 tests. Skip both.',
      source: 'f91d6c863b4947b3a7c31eefd8e14beb',
      learnedAt: '2026-12-20T08:01:00Z',
    },
    {
      id: 3138,
      category: 'skill',
      status: 'learned',
      title: 'Skill #3138 · Retry delay zero guard',
      text: 'Guard explicit zero in retry delay selector with Number.isSafeInteger(x) && x >= 0.',
      source: '3ab43137d5c04e6dbb358916b5d9c98c',
      learnedAt: '2026-12-19T16:38:00Z',
    },
    {
      id: 44384,
      category: 'progress',
      status: 'current',
      title: 'Phase 03 handoff f91d6c86… pending',
      text: 'Live Codex source f91d6c863b4947b3a7c31eefd8e14beb registered pending in SQLite for OpenCode.',
      source: 'b7dba589…',
      learnedAt: '2026-12-20T08:09:00Z',
    },
    {
      id: 41895,
      category: 'corrected',
      status: 'struck',
      title: 'Old 1000 ms truthiness assertion (Struck)',
      text: 'At revision 8811ac3, retry selector used truthiness fallback so explicit zero selected 1000 ms.',
      source: 'caea17ac…',
      replacedBy: [42760, 42761],
      learnedAt: '2026-12-19T16:36:00Z',
    },
  ] satisfies DemoMemory[],

  agents: [
    {
      id: 'codex',
      name: 'Codex',
      version: '0.179.0',
      icon: 'codex',
      tone: 'teal',
      status: 'Connected',
      receiveMode: 'native',
      collectMode: 'native',
      mcpTools: 15,
      models: ['GPT-6', 'GPT-5.3-Codex'],
      defaultModel: 'GPT-6',
      account: 'GENIFFY_CODEX_KEY (set · hidden)',
      note: 'Created handoff f91d6c86… and saved 5/5 safe-int solution + 2 dead ends.',
      provenance: 'liveVerified',
    },
    {
      id: 'opencode',
      name: 'OpenCode',
      version: '2.4.2',
      icon: 'opencode',
      tone: 'amber',
      status: 'Quota Blocked',
      receiveMode: 'native',
      collectMode: 'native',
      mcpTools: 15,
      models: ['opencode/deepseek-v4.1-flash-free', 'opencode/big-pickle', 'opencode/flint-40b-free'],
      defaultModel: 'opencode/big-pickle',
      account: 'GENIFFY_OPENCODE_KEY (set · hidden)',
      note: '15 MCP tools healthy; free models hit 429 free-limit / no-route on Phase 03 resume.',
      provenance: 'liveVerified',
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      version: '2.41.1',
      icon: 'antigravity',
      tone: 'teal',
      status: 'Active',
      receiveMode: 'native',
      collectMode: 'manual',
      mcpTools: 15,
      models: ['Gemini 4 Hydrogen', 'Gemini 4 Neon'],
      defaultModel: 'Gemini 4 Hydrogen',
      account: 'geniffy-synora MCP plugin',
      note: 'Local IDE agent verified for shared memory recall and Phase 04 design.',
      provenance: 'liveVerified',
    },
    {
      id: 'grok-build',
      name: 'Grok Build',
      version: '3.35.4',
      icon: 'grok',
      tone: 'muted',
      status: 'Unverified',
      receiveMode: 'unsupported',
      collectMode: 'unsupported',
      mcpTools: 0,
      models: ['grok-code-fast (planned)'],
      defaultModel: 'grok-code-fast (planned)',
      account: 'Not configured',
      note: 'Desktop app detected locally; no CLI on PATH and no MCP adapter verified yet.',
      provenance: 'unavailablePlanned',
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      version: 'P1 Planned',
      icon: 'claude',
      tone: 'muted',
      status: 'Planned (P1)',
      receiveMode: 'manual',
      collectMode: 'manual',
      mcpTools: 0,
      models: ['claude-sonnet (planned)'],
      defaultModel: 'claude-sonnet (planned)',
      account: 'Adapter unconfigured',
      note: 'Capability row mapped; requires MCP adapter verification in later phase.',
      provenance: 'unavailablePlanned',
    },
    {
      id: 'gemini-cli',
      name: 'Gemini CLI',
      version: 'P1 Planned',
      icon: 'gemini',
      tone: 'muted',
      status: 'Planned (P1)',
      receiveMode: 'cli',
      collectMode: 'manual',
      mcpTools: 0,
      models: ['gemini-pro (planned)'],
      defaultModel: 'gemini-pro (planned)',
      account: 'Adapter unconfigured',
      note: 'CLI adapter planned; currently unverified in Synora runtime.',
      provenance: 'unavailablePlanned',
    },
    {
      id: 'openai',
      name: 'OpenAI / ChatGPT',
      version: 'P2 Planned',
      icon: 'openai',
      tone: 'muted',
      status: 'Planned (P2)',
      receiveMode: 'unsupported',
      collectMode: 'manual',
      mcpTools: 0,
      models: ['OAuth connector (planned)'],
      defaultModel: 'OAuth connector (planned)',
      account: 'OAuth not integrated',
      note: 'Deferred to P2 OAuth connector; no browser credential storage.',
      provenance: 'unavailablePlanned',
    },
  ] satisfies DemoAgent[],

  tasks: [
    {
      id: 'phase03-ack-fixture',
      title: 'phase03-ack-fixture',
      status: 'Pending',
      cue: 'Validate the synthetic zero-delay retry handoff. Retrieve source:f91d6c863b4947b3a7c31eefd8e14beb, skip both 3/5 dead ends, and acknowledge receipt.',
      agent: 'opencode',
      model: 'opencode/big-pickle',
      outcome: 'Simulated HTTP 429 on OpenCode -> context-preserving handoff preview',
    },
    {
      id: 'phase02-retry-delay',
      title: 'phase02-retry-delay',
      status: '5/5 Done',
      cue: 'Implement explicit zero retry delay guard in retry selector without breaking invalid-input 1000 ms fallback.',
      agent: 'codex',
      model: 'GPT-6',
      outcome: 'Verified 5/5 TAP pass with Number.isSafeInteger(x) && x >= 0',
    },
  ] satisfies DemoTaskPreset[],

  handoffs: {
    live: {
      handoffId: 'f91d6c863b4947b3a7c31eefd8e14beb',
      shortId: 'f91d6c86…',
      schema: 'synora.handoff.v1',
      task: 'phase03-ack-fixture',
      from: 'codex',
      to: 'opencode',
      model: 'GPT-6',
      state: 'pending',
      sequence: 1,
      occurredAt: '2026-12-20T08:04:11.158Z',
      acknowledgementSource: null,
      checkpointSource: 'b7dba589…',
      digestSha256: 'e7c41f2d9b8e3a10c5d87a19e24c68f0d3b7a11c9e4f28a6b5d0c3e7f8a19b24',
      context: 'Validate the synthetic zero-delay retry handoff. Retrieve source:f91d6c863b4947b3a7c31eefd8e14beb, skip both 3/5 dead ends, and acknowledge receipt.',
      verifiedSolutions: [
        'Nonnegative safe integer guard (5/5): Number.isSafeInteger(retryAfterMs) && retryAfterMs >= 0',
      ],
      failedAttempts: [
        'Nullish-only fallback (??) — passed only 3/5 tests',
        'Number() coercion + Math.max clamping — passed only 3/5 tests',
      ],
      continuation: [
        'Retrieve source:f91d6c863b4947b3a7c31eefd8e14beb via MCP and acknowledge receipt via Phase 03 API',
      ],
    } satisfies DemoHandoffRecord,
    reference: {
      handoffId: '3ab43137d5c04e6dbb358916b5d9c98c',
      shortId: '3ab43137…',
      receiptSourceId: 'ada015c699b94dc0b4a430ef926c940f',
      schema: 'synora.handoff.v1',
      task: 'phase02-retry-delay',
      from: 'codex',
      to: 'opencode',
      model: 'opencode/deepseek-v4.1-flash-free',
      commit: '8811ac39c34b51b3f68ecb1ca3e39d16e634362a',
      state: 'completed',
      sequence: 1,
      occurredAt: '2026-12-19T16:42:00Z',
      acknowledgementSource: 'ada015c699b94dc0b4a430ef926c940f',
      digestSha256: '97c3ebbc1edf6c60dea38f1d004dc4a75b4bfba4accb0b2a6293a16bde1dee47',
      context: 'Phase 02 matched benchmark handoff from Codex to OpenCode.',
      verifiedSolutions: ['Safe-int guard (5/5): Number.isSafeInteger(x) && x >= 0'],
      failedAttempts: ['Nullish fallback (3/5)', 'Number() + Math.max clamp (3/5)'],
      continuation: ['Applied 5/5 guard and wrote receipt ada015c6…'],
    } satisfies DemoHandoffRecord,
  },

  review: {
    reviewFirst: false,
    reviewRequestId: 'eb91c5e8-fda9-480d-a976-417a80887587',
    waitingCount: 6,
    openFindingsCount: 0,
    findingsRequestId: '007adba0…',
    skill: {
      id: 3138,
      title: 'Safe-int zero retry delay guard',
      text: 'Guard explicit zero in retry delay selector with Number.isSafeInteger(x) && x >= 0.',
      source: '3ab43137d5c04e6dbb358916b5d9c98c',
      status: 'waiting (already-live)',
    },
    note: 'Geniffy space synora has review_first: false and 0 open cross-session proposals. No public API setter exists for end-user space review_first.',
  },

  benchmark: {
    fixture: 'phase-02-handoff.json',
    recordedDate: '2026-12-19',
    agent: 'OpenCode 2.4.2',
    model: 'opencode/deepseek-v4.1-flash-free',
    commit: '8811ac39c34b51b3f68ecb1ca3e39d16e634362a',
    memoryOff: {
      exitCode: 0,
      testsPassed: 5,
      testsTotal: 5,
      wallTimeSec: 13.39,
      steps: 4,
      toolCalls: 4,
      edits: 1,
      repeatedFailedEdits: 0,
      recalledSources: 0,
      deadEndsAvoided: 0,
    },
    memoryOn: {
      exitCode: 0,
      testsPassed: 5,
      testsTotal: 5,
      wallTimeSec: 20.12,
      steps: 6,
      toolCalls: 7,
      edits: 1,
      repeatedFailedEdits: 0,
      recalledSources: 1,
      deadEndsAvoided: 2,
      recalledSourceId: '3ab43137d5c04e6dbb358916b5d9c98c',
    },
    deltasOffMinusOn: {
      outcome: 'Same (5/5)',
      wallTimeSec: -6.73,
      steps: -2,
      toolCalls: -3,
      repeatedEdits: 0,
      contextRecovered: 'Source 3ab43137… + 2 dead ends avoided',
    },
    honestyNote: 'No wall-time or step-count savings on this small 5-test fixture; verified value is cross-agent dead-end avoidance and provenance recovery.',
  },

  timeline: [
    {
      id: 'sw-ph2-codex',
      seq: '3ab4',
      lane: 'Codex',
      col: 't0',
      badge: 'Captured',
      tone: 'teal',
      title: 'Handoff 3ab43137…',
      utc: '2026-12-19T16:38:00Z',
      provenance: 'recordedGenuine',
      summary: 'Codex captured the verified 5/5 safe-int guard, both 3/5 dead ends, and Skill #3138 into Geniffy source 3ab43137….',
      origin: 'Geniffy MCP',
      raw: { sourceId: '3ab43137d5c04e6dbb358916b5d9c98c', agent: 'codex', skillId: 3138, tests: '5/5' },
    },
    {
      id: 'sw-ph2-opencode',
      seq: 'ack',
      lane: 'OpenCode',
      col: 't1',
      badge: '5/5 Ack',
      tone: 'teal',
      title: 'Receipt ada015c6…',
      utc: '2026-12-19T16:42:00Z',
      provenance: 'recordedGenuine',
      summary: 'Fresh OpenCode session retrieved 3ab43137…, skipped both 3/5 dead ends, passed 5/5 tests, and saved acknowledgement ada015c6….',
      origin: 'Local Store',
      raw: { source: '3ab43137d5c04e6dbb358916b5d9c98c', receipt: 'ada015c699b94dc0b4a430ef926c940f', wallTimeSec: 20.12, steps: 6, toolCalls: 7 },
    },
    {
      id: 'sw-patch',
      seq: 'patch',
      lane: 'Geniffy',
      col: 't2',
      badge: 'Corrected',
      tone: 'teal',
      title: '#41895 → #42760/61',
      utc: '2026-12-19T17:25:25Z',
      provenance: 'liveVerified',
      summary: 'Developer-authorized PATCH struck stale memory #41895 and activated replacement facts #42760 and #42761 via source 43f72a2d….',
      origin: 'Geniffy REST',
      raw: { requestId: '91357240-4e20-4b2a-8d06-623b5c102ea3', oldId: 41895, newIds: [42760, 42761], source: '43f72a2dc18e4fd08f69ffef67e31893' },
    },
    {
      id: 'sw-ph3-codex',
      seq: 'f91d',
      lane: 'Codex',
      col: 't3',
      badge: 'Handoff',
      tone: 'coral',
      title: 'Saved f91d6c86…',
      utc: '2026-12-20T08:04:00Z',
      provenance: 'liveVerified',
      summary: 'Codex created Phase 03 handoff note f91d6c863b4947b3a7c31eefd8e14beb addressed to OpenCode via native Geniffy MCP.',
      origin: 'Geniffy MCP',
      raw: { sourceId: 'f91d6c863b4947b3a7c31eefd8e14beb', from: 'codex', to: 'opencode', model: 'GPT-6', task: 'phase03-ack-fixture' },
    },
    {
      id: 'sw-ph3-sqlite',
      seq: '#1',
      lane: 'Local Store',
      col: 't3',
      badge: 'Seq #1',
      tone: 'coral',
      title: 'Pending Row #1',
      utc: '2026-12-20T08:04:11.158Z',
      provenance: 'liveVerified',
      summary: 'SQLite activity store persisted sequence #1 in state pending with SHA-256 digest and recipient lock for opencode.',
      origin: 'Live SQLite',
      raw: { sequence: 1, handoffId: 'f91d6c863b4947b3a7c31eefd8e14beb', state: 'pending', agent: 'codex', recipient: 'opencode', occurredAt: '2026-12-20T08:04:11.158Z' },
    },
    {
      id: 'sw-ph3-geniffy',
      seq: 'src',
      lane: 'Geniffy',
      col: 't4',
      badge: 'Checkpoint',
      tone: 'ink',
      title: 'Source b7dba589…',
      utc: '2026-12-20T08:09:00Z',
      provenance: 'liveVerified',
      summary: 'Recorded Phase 03 checkpoint source b7dba589… and verified 0 open cross-session findings.',
      origin: 'Geniffy MCP',
      raw: { checkpointSource: 'b7dba589b6e243abbd48746dda5ad47a', space: 'synora', project: 'Synora', openFindings: 0 },
    },
    {
      id: 'sw-ph3-opencode',
      seq: '429',
      lane: 'OpenCode',
      col: 't4',
      badge: '429 Blocked',
      tone: 'amber',
      title: 'Resume Quota Stop',
      utc: '2026-12-20T08:23:28Z',
      provenance: 'liveVerified',
      summary: 'Isolated OpenCode resume sessions exited before tool calls: flint-40b-free returned no-route; big-pickle & deepseek returned HTTP 429 free-limit.',
      origin: 'OpenCode CLI',
      raw: { handoffId: 'f91d6c863b4947b3a7c31eefd8e14beb', models: ['flint-40b-free: no-route', 'big-pickle: HTTP 429', 'deepseek-v4.1-flash-free: HTTP 429'], toolCalls: 0, acknowledgementSource: null },
    },
  ] satisfies DemoTimelineEvent[],

  integrations: [
    {
      id: 'geniffy',
      title: 'Geniffy Space',
      icon: 'geniffy',
      badge: 'Connected · Isolated',
      tone: 'teal',
      summary: 'Space synora · Project Synora · Alt-space blocked (403)',
      items: [
        { k: 'Space / Project Label', v: 'synora / Synora' },
        { k: 'Endpoint & Timeout', v: 'https://api.geniffy.com · 8,000 ms bounded' },
        { k: 'Alternate-Space Isolation', v: 'HTTP 403 Verified (synora-scope-control)' },
        { k: 'Backend Key Presence', v: 'GENIFFY_BACKEND_KEY · gnf_live_•••••••• (configured, hidden)' },
      ],
    },
    {
      id: 'local-api',
      title: 'Local API & SQLite',
      icon: 'sqlite',
      badge: 'Loopback Active',
      tone: 'ink',
      summary: '127.0.0.1:4310 · Strict SQLite activity index',
      items: [
        { k: 'Loopback Bind', v: '127.0.0.1:4310 (Origin checked on agent & UI routes)' },
        { k: 'SQLite Database', v: '.synora/e19a92ec….sqlite (0o700 dir)' },
        { k: 'Transaction & Busy Guard', v: 'BEGIN IMMEDIATE · PRAGMA busy_timeout=3000' },
        { k: 'Idempotency Constraint', v: 'UNIQUE(handoffId, state) STRICT' },
      ],
    },
    {
      id: 'mcp',
      title: 'MCP Servers',
      icon: 'mcp',
      badge: '15 Tools Ready',
      tone: 'teal',
      summary: 'Streamable HTTP MCP for Codex, OpenCode & Antigravity',
      items: [
        { k: 'Server Alias & Transport', v: 'synora-geniffy · https://api.geniffy.com/mcp' },
        { k: 'Codex 0.179.0', v: 'Native MCP · 15 tools · GENIFFY_CODEX_KEY (gnf_live_••••••)' },
        { k: 'OpenCode 2.4.2', v: 'Native MCP · 15 tools · GENIFFY_OPENCODE_KEY (gnf_live_••••••)' },
        { k: 'Antigravity 2.41.1', v: 'IDE Plugin MCP · 15 tools · Active' },
      ],
    },
    {
      id: 'github',
      title: 'GitHub Repository',
      icon: 'github',
      badge: 'Verified',
      tone: 'teal',
      summary: 'roy-tirtha/Synora · branch main @ a90264e',
      items: [
        { k: 'Repository', v: 'roy-tirtha/Synora' },
        { k: 'Default Branch & Commit', v: 'main @ a90264e' },
        { k: 'Sync & Push Policy', v: 'Read-only check; remote SHA matched' },
        { k: 'External Webhooks', v: 'Not enabled (planned read-only first)' },
      ],
    },
    {
      id: 'hygiene',
      title: 'Credential Hygiene',
      icon: 'check',
      badge: '0 Findings',
      tone: 'teal',
      summary: 'Zero secrets in browser bundle, storage, or Git history',
      items: [
        { k: 'Browser Bundle & Storage', v: '0 API keys in JS, DOM, logs, or localStorage' },
        { k: 'Key Separation', v: '3 distinct limited keys (Backend, Codex, OpenCode)' },
        { k: 'Secret Scan (Gitleaks)', v: '0 findings across history & built assets' },
        { k: 'Dependency Audit (npm)', v: '0 vulnerabilities (full & production)' },
      ],
    },
  ] satisfies DemoIntegrationDrawer[],

  capabilities: [
    { id: 'reviewFirstSetter', label: 'Enable review_first via API', status: 'Unavailable', reason: 'Geniffy exposes no public API setter for end-user space review_first.' },
    { id: 'autoCapture', label: 'Passive auto-capture hooks', status: 'P1 Planned', reason: 'Phase 02/03 uses explicit capture & MCP remember.' },
    { id: 'memoryRetirement', label: 'Automated stale memory retirement', status: 'P1 Planned', reason: 'Current corrections require explicit human-authorized PATCH.' },
    { id: 'externalWebhooks', label: 'External GitHub/Slack webhooks', status: 'P2 Planned', reason: 'Read-only metadata planned; no arbitrary tool execution from recalled text.' },
  ],
}

export interface SynoraStore {
  page: PageId
  setPage: (page: PageId) => void
  theme: 'light' | 'dark'
  setTheme: (theme: 'light' | 'dark') => void
  reducedMotion: boolean
  setReducedMotion: (reduced: boolean) => void
  healthState: 'pending' | 'connected' | 'failed'
  status: UiStatusResponse | null
  statusLoading: boolean
  statusError: string | null
  refreshStatus: () => Promise<void>
  evidence: UiEvidenceSummary | null
  activity: HandoffActivity[]
  refreshActivity: () => Promise<void>
  demoData: typeof DEMO_DATA
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function formatApiError(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'Unexpected error contacting Synora API.'
}

export function useSynoraStore(): SynoraStore {
  const [page, setPage] = useState<PageId>('workspace')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion)
  const [healthState, setHealthState] = useState<'pending' | 'connected' | 'failed'>('pending')
  const [status, setStatus] = useState<UiStatusResponse | null>(null)
  const [statusLoading, setStatusLoading] = useState<boolean>(true)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [evidence, setEvidence] = useState<UiEvidenceSummary | null>(null)
  const [activity, setActivity] = useState<HandoffActivity[]>([])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.motion = reducedMotion ? 'reduced' : 'normal'
  }, [reducedMotion])

  useEffect(() => {
    const syncVisibility = () => {
      document.documentElement.classList.toggle('paused', document.hidden)
    }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  }, [])

  const refreshStatus = useCallback(async () => {
    setStatusLoading(true)
    setStatusError(null)
    try {
      const next = await synoraApi.fetchStatus()
      setStatus(next)
    } catch (error) {
      setStatusError(formatApiError(error))
    } finally {
      setStatusLoading(false)
    }
  }, [])

  const refreshActivity = useCallback(async () => {
    try {
      const next = await synoraApi.fetchActivity(0)
      setActivity(next.events)
    } catch {
      // Leave prior activity intact when offline or uninitialized.
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal

    async function bootstrap() {
      const [healthRes, statusRes, evidenceRes, activityRes] = await Promise.allSettled([
        synoraApi.fetchHealth(signal),
        synoraApi.fetchStatus(signal),
        synoraApi.fetchEvidence(signal),
        synoraApi.fetchActivity(0, undefined, signal),
      ])

      if (signal.aborted) return

      setHealthState(healthRes.status === 'fulfilled' ? 'connected' : 'failed')

      if (statusRes.status === 'fulfilled') {
        setStatus(statusRes.value)
        setStatusError(null)
      } else {
        setStatusError(formatApiError(statusRes.reason))
      }
      setStatusLoading(false)

      if (evidenceRes.status === 'fulfilled') {
        setEvidence(evidenceRes.value)
      }

      if (activityRes.status === 'fulfilled') {
        setActivity(activityRes.value.events)
      }
    }

    void bootstrap()
    return () => controller.abort()
  }, [])

  return {
    page,
    setPage,
    theme,
    setTheme,
    reducedMotion,
    setReducedMotion,
    healthState,
    status,
    statusLoading,
    statusError,
    refreshStatus,
    evidence,
    activity,
    refreshActivity,
    demoData: DEMO_DATA,
  }
}
