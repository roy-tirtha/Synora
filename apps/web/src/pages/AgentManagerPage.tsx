import { useMemo, useState, type JSX } from 'react'
import type { UiAgentSummary } from '@synora/contracts'
import { ProvenanceBadge, TechInspector } from '../components/Common'
import { SynoraIcon, type IconName } from '../components/Icons'
import { IsoNode, IsoPackage, IsoWire, IsoZone } from '../components/IsoPrimitives'
import type { ProvenanceKey, SynoraStore } from '../state/useSynoraStore'

interface AgentDisplay {
  id: string
  name: string
  version: string
  icon: IconName
  tone: 'teal' | 'amber' | 'coral' | 'muted'
  statusLabel: string
  rawStatus: string
  receiveMode: string
  collectMode: string
  inspectMode: string
  mcpMode: string
  mcpTools: number
  models: string[]
  defaultModel: string
  accounts: string[]
  note: string
  provenance: ProvenanceKey
}

const ACCOUNTS_BY_AGENT: Record<string, string[]> = {
  antigravity: ['geniffy-synora MCP plugin (local)', 'Workspace Authorized Profile'],
  'grok-build': ['Not configured (P1 adapter pending)'],
  'claude-code': ['Adapter unconfigured (P1 planned)'],
  'gemini-cli': ['Adapter unconfigured (P1 planned)'],
  openai: ['OAuth connector not integrated (P2)'],
}

const MAIN_BRAIN_MODES = [
  { id: 'geniffy-isolated', label: 'Geniffy Space (synora · strict 403 isolation)' },
  { id: 'geniffy-read-only', label: 'Geniffy Read-Only Recall (no write mutations)' },
  { id: 'local-sqlite-only', label: 'Local SQLite Handoff Index Only (offline fallback)' },
]

function iconForKind(kind: string): IconName {
  if (kind === 'codex') return 'codex'
  if (kind === 'opencode') return 'opencode'
  if (kind === 'antigravity') return 'antigravity'
  if (kind === 'grok-build' || kind === 'grok') return 'grok'
  if (kind === 'claude-code' || kind === 'claude') return 'claude'
  if (kind === 'gemini-cli' || kind === 'gemini') return 'gemini'
  if (kind === 'openai') return 'openai'
  return 'worker'
}

function toneForStatus(status: string): AgentDisplay['tone'] {
  if (status === 'quota-blocked') return 'amber'
  if (status === 'connected' || status === 'active') return 'teal'
  return 'muted'
}

function labelForStatus(status: string): string {
  if (status === 'quota-blocked') return 'Quota Blocked'
  if (status === 'connected') return 'Connected'
  if (status === 'active') return 'Active'
  if (status === 'unverified') return 'Unverified'
  if (status === 'planned') return 'Planned'
  return status
}

function mapLiveAgent(ag: UiAgentSummary): AgentDisplay {
  const isVerified = ag.status === 'connected' || ag.status === 'active' || ag.status === 'quota-blocked'
  const models = ag.models.length > 0 ? ag.models : ['Not configured']
  const accounts = ag.id === 'codex' || ag.id === 'opencode'
    ? [`${ag.id === 'codex' ? 'GENIFFY_CODEX_KEY' : 'GENIFFY_OPENCODE_KEY'} (${ag.keyConfigured ? 'set · hidden' : 'not configured'})`]
    : ACCOUNTS_BY_AGENT[ag.id] ?? [
      ag.keyConfigured ? 'Scoped environment key (set · hidden)' : 'Not configured',
    ]
  return {
    id: ag.id,
    name: ag.name,
    version: ag.version ?? (ag.status === 'planned' ? 'Planned' : 'local'),
    icon: iconForKind(ag.kind),
    tone: toneForStatus(ag.status),
    statusLabel: labelForStatus(ag.status),
    rawStatus: ag.status,
    receiveMode: ag.receiveMode,
    collectMode: ag.collectMode,
    inspectMode: ag.inspectMode,
    mcpMode: ag.mcpMode,
    mcpTools: ag.mcpToolsCount,
    models,
    defaultModel: models[0] ?? 'Not configured',
    accounts,
    note: ag.note,
    provenance: isVerified ? 'liveVerified' : ag.status === 'planned' ? 'unavailablePlanned' : 'recordedGenuine',
  }
}

export function AgentManagerPage({ store }: { store: SynoraStore }): JSX.Element {
  const { demoData, status, statusLoading, statusError, refreshStatus, evidence, reducedMotion } = store

  const [selectedId, setSelectedId] = useState<string>('opencode')
  const [fallbackMode, setFallbackMode] = useState<'live' | 'simulate'>('live')
  const [fallbackTarget, setFallbackTarget] = useState<'antigravity' | 'codex'>('antigravity')
  const [mainBrainConfig, setMainBrainConfig] = useState<string>('geniffy-isolated')
  const [accountChoice, setAccountChoice] = useState<Record<string, string>>({})
  const [modelChoice, setModelChoice] = useState<Record<string, string>>({})

  const usingLive = Boolean(status?.agents && status.agents.length > 0)

  const agents = useMemo<AgentDisplay[]>(() => {
    if (status?.agents && status.agents.length > 0) {
      return status.agents.map(mapLiveAgent)
    }
    return demoData.agents.map((a) => ({
      id: a.id,
      name: a.name,
      version: a.version,
      icon: a.icon,
      tone: a.tone,
      statusLabel: a.status,
      rawStatus: a.status.toLowerCase(),
      receiveMode: a.receiveMode,
      collectMode: a.collectMode,
      inspectMode: a.provenance === 'liveVerified' ? 'native' : 'unsupported',
      mcpMode: a.mcpTools > 0 ? 'native' : 'unsupported',
      mcpTools: a.mcpTools,
      models: a.models,
      defaultModel: a.defaultModel,
      accounts: ACCOUNTS_BY_AGENT[a.id] ?? [a.account],
      note: a.note,
      provenance: a.provenance,
    }))
  }, [status, demoData.agents])

  const selected = useMemo(
    () => agents.find((a) => a.id === selectedId) ?? agents[0],
    [agents, selectedId],
  )

  const targetAgent = useMemo(
    () => agents.find((a) => a.id === fallbackTarget) ?? agents[0],
    [agents, fallbackTarget],
  )

  const openCodeAttempts = useMemo(() => {
    if (evidence?.phase03.openCodeAttempts && evidence.phase03.openCodeAttempts.length > 0) {
      return evidence.phase03.openCodeAttempts.map((a) => ({
        model: a.model,
        errorCode: a.httpStatus ? `HTTP ${a.httpStatus} ${a.error}` : a.error,
        toolCalls: 0,
      }))
    }
    return demoData.opencodeModels
  }, [evidence, demoData.opencodeModels])

  const sim = fallbackMode === 'simulate'
  const unverifiedOrPlanned = agents.filter((agent) => agent.rawStatus === 'unverified' || agent.rawStatus === 'planned').length
  const anim = !reducedMotion
  const curAccount = selected ? (accountChoice[selected.id] ?? selected.accounts[0] ?? 'Not configured') : ''
  const curModel = selected ? (modelChoice[selected.id] ?? selected.defaultModel) : ''

  const mcpSnippet = {
    mcp: {
      'synora-geniffy': {
        type: 'remote',
        url: 'https://api.geniffy.com/mcp',
        headers: {
          Authorization: `Bearer \${${selected?.id === 'codex' ? 'GENIFFY_CODEX_KEY' : 'GENIFFY_OPENCODE_KEY'}}`,
        },
      },
    },
  }

  return (
    <section className="page p-agents active" aria-label="Agent & Adapter Manager">
      <div className="chip-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="metric-chip">
          <span className="chip-label"><span>NATIVE MCP</span><span>RECORDED</span></span>
          <span className="chip-value">Codex · OpenCode · Antigravity</span>
        </div>
        <div className="metric-chip">
          <span className="chip-label"><span>KEY ISOLATION</span><span>SCOPED</span></span>
          <span className="chip-value">3 Keys · 0 Exposed</span>
        </div>
        <div className="metric-chip focus">
          <span className="chip-label"><span>OPENCODE ROUTE</span><span>LIVE GATE</span></span>
          <span className="chip-value">429 Free-Limit / No-Route</span>
        </div>
        <div className="metric-chip">
          <span className="chip-label"><span>ADAPTER REGISTRY</span><span>{usingLive ? 'LIVE API' : 'FALLBACK'}</span></span>
          <span className="chip-value">{unverifiedOrPlanned} Unverified / Planned</span>
        </div>
      </div>

      <div className="agents-split">
        <div className="card graph-surface p14-scroll" style={{ gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <span className="eyebrow">Provider Adapters</span>
              <h2 className="h2">Agent Capabilities &amp; Connections</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`tag ${usingLive ? 'tag-teal' : 'tag-amber'}`}>
                {usingLive ? 'Live /api/ui/status' : statusLoading ? 'Loading Status…' : 'Snapshot Fallback'}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-subtle"
                onClick={() => void refreshStatus()}
                disabled={statusLoading}
              >
                <SynoraIcon name="replay" size={12} /> {statusLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          </div>

          {!usingLive && statusError ? (
            <div className="callout callout-amber">
              <strong>Live Agent Status Unavailable</strong>
              {statusError} — Showing fallback adapter registry without hiding quota-blocked or unverified states.
            </div>
          ) : null}

          <div className="agents-grid">
            {agents.map((a) => {
              const isSelected = selected?.id === a.id
              const slabTone = a.tone === 'teal' ? 'teal' : a.tone === 'amber' ? 'amber' : 'muted'
              const tagTone = a.tone === 'teal' ? 'tag-teal' : a.tone === 'amber' ? 'tag-amber' : 'tag-muted'
              return (
                <button
                  key={a.id}
                  type="button"
                  className={`slab interactive ${slabTone}${isSelected ? ' selected' : ''}`}
                  onClick={() => setSelectedId(a.id)}
                >
                  <div className="slab-head">
                    <span className="slab-title">
                      <span className={`p14-agent-icon ${a.tone}`}>
                        <SynoraIcon name={a.icon} size={15} />
                      </span>
                      <span>
                        {a.name}{' '}
                        <span style={{ fontWeight: 500, color: 'var(--muted)' }}>{a.version}</span>
                      </span>
                    </span>
                    <span className={`tag ${tagTone}`}>{a.statusLabel}</span>
                  </div>
                  <div className="slab-meta">
                    Receive: <strong>{a.receiveMode}</strong> · Collect: <strong>{a.collectMode}</strong> · MCP: {a.mcpTools} tools
                  </div>
                </button>
              )
            })}
          </div>

          <div style={{ marginTop: 2 }}>
            <span className="eyebrow" style={{ display: 'block', marginBottom: 5 }}>
              Capability Matrix (Native · CLI · Manual · Unverified · Unsupported)
            </span>
            <div className="tbl">
              <div className="tbl-row head" style={{ gridTemplateColumns: '132px 76px 76px 56px minmax(0,1fr)' }}>
                <span>Agent</span>
                <span>Receive</span>
                <span>Collect</span>
                <span>Tools</span>
                <span>Status</span>
              </div>
              {agents.map((a) => {
                const isSel = selected?.id === a.id
                return (
                  <div
                    key={a.id}
                    role="button"
                    tabIndex={0}
                    className={`tbl-row interactive mono${isSel ? ' sel' : ''}`}
                    style={{ gridTemplateColumns: '132px 76px 76px 56px minmax(0,1fr)', fontSize: 11 }}
                    onClick={() => setSelectedId(a.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(a.id)
                      }
                    }}
                  >
                    <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <SynoraIcon name={a.icon} size={13} /> {a.name}
                    </span>
                    <span>{a.receiveMode}</span>
                    <span>{a.collectMode}</span>
                    <span>{a.mcpTools}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--muted)' }}>
                      {a.statusLabel}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="right-rail">
          <div className="card" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <SynoraIcon name="brain" size={13} /> Main Brain Provider Config
              </span>
              <span className={`tag ${status?.provider.state === 'ready' ? 'tag-teal' : 'tag-amber'}`}>
                {status?.provider.state ?? 'snapshot'}
              </span>
            </div>
            <div className="p14-field">
              <label className="eyebrow" htmlFor="mainBrainProviderSel">Memory Authority &amp; Routing Policy</label>
              <select
                id="mainBrainProviderSel"
                className="select"
                value={mainBrainConfig}
                onChange={(e) => setMainBrainConfig(e.target.value)}
                style={{ width: '100%' }}
              >
                {MAIN_BRAIN_MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="mini-row">
              <span>Space / Project</span>
              <span>{status?.provider.space ?? demoData.workspace.space} / {status?.provider.project ?? demoData.workspace.project}</span>
            </div>
          </div>

          {selected ? (
            <div className="card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <SynoraIcon name={selected.icon} size={13} /> {selected.name} · {selected.version}
                </span>
                <ProvenanceBadge provenance={selected.provenance} />
              </div>
              <p className="p-sm">{selected.note}</p>

              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 8 }}>
                <div className="p14-field">
                  <label className="eyebrow" htmlFor="agAccountSel">Account / Auth</label>
                  <select
                    id="agAccountSel"
                    className="select"
                    value={curAccount}
                    onChange={(e) =>
                      setAccountChoice((prev) => ({ ...prev, [selected.id]: e.target.value }))
                    }
                    style={{ width: '100%' }}
                  >
                    {selected.accounts.map((ac) => (
                      <option key={ac} value={ac}>{ac}</option>
                    ))}
                  </select>
                </div>
                <div className="p14-field">
                  <label className="eyebrow" htmlFor="agModelSel">Model</label>
                  <select
                    id="agModelSel"
                    className="select"
                    value={curModel}
                    onChange={(e) =>
                      setModelChoice((prev) => ({ ...prev, [selected.id]: e.target.value }))
                    }
                    style={{ width: '100%' }}
                  >
                    {selected.models.map((md) => (
                      <option key={md} value={md}>{md}</option>
                    ))}
                  </select>
                </div>
              </div>

              {selected.id === 'opencode' ? (
                <div className="tbl">
                  <div className="tbl-row head" style={{ gridTemplateColumns: 'minmax(0,1fr) 158px 46px' }}>
                    <span>Observed Model</span>
                    <span>Error Code</span>
                    <span>Calls</span>
                  </div>
                  {openCodeAttempts.map((m) => (
                    <div
                      key={m.model}
                      className="tbl-row mono"
                      style={{ gridTemplateColumns: 'minmax(0,1fr) 158px 46px', fontSize: 10.6 }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {m.model.replace('opencode/', '')}
                      </span>
                      <span style={{ color: 'var(--coral-ink)', whiteSpace: 'nowrap' }}>
                        {m.errorCode.replace('HTTP 429 ', '429 ')}
                      </span>
                      <span>{m.toolCalls}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="card" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="eyebrow">Live Quota Fallback Diagram</span>
              <div className="p14-seg">
                <button
                  type="button"
                  className={`p14-seg-btn${fallbackMode === 'live' ? ' active' : ''}`}
                  onClick={() => setFallbackMode('live')}
                >
                  Live State (OpenCode 429 Blocked)
                </button>
                <button
                  type="button"
                  className={`p14-seg-btn coral${fallbackMode === 'simulate' ? ' active' : ''}`}
                  onClick={() => setFallbackMode('simulate')}
                >
                  Simulate Continuation
                </button>
              </div>
            </div>

            <div style={{ height: 192, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--surface)', overflow: 'hidden' }}>
              <svg
                className="iso-svg"
                viewBox="0 0 468 206"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="2.5D Quota Fallback Routing Diagram"
              >
                <IsoZone
                  x={6}
                  y={4}
                  w={456}
                  h={198}
                  label="Live Quota Fallback"
                  badge={sim ? 'Simulation' : 'Live State'}
                  tone={sim ? 'coral' : 'amber'}
                />
                <IsoWire
                  d="M 192 94 C 218 94, 220 68, 246 68"
                  tone="amber"
                  label="429 block"
                  dashed
                  dimmed={sim}
                  highlighted={!sim}
                />
                <IsoWire
                  d="M 192 122 C 218 122, 220 154, 246 154"
                  tone={sim ? 'teal' : 'muted'}
                  label={sim ? 'f91d6c86…' : 'standby'}
                  dashed={!sim}
                  dimmed={!sim}
                  highlighted={sim}
                  animated={sim && anim}
                />
                <IsoPackage
                  id="fb-pkg"
                  x={16}
                  y={66}
                  w={176}
                  h={82}
                  title="Context Package"
                  subtitle="f91d6c86… intact"
                  badge="Preserved"
                  tone={sim ? 'teal' : 'coral'}
                  pulse={sim && anim}
                />
                <IsoNode
                  id="fb-opencode"
                  x={246}
                  y={34}
                  w={204}
                  h={68}
                  title="OpenCode"
                  subtitle="429 / no-route"
                  badge="Blocked"
                  icon="opencode"
                  tone="amber"
                  dimmed={sim}
                />
                <IsoNode
                  id="fb-target"
                  x={246}
                  y={120}
                  w={204}
                  h={68}
                  title={targetAgent?.name ?? 'Antigravity'}
                  subtitle={`${targetAgent?.mcpTools ?? 15} MCP tools`}
                  badge={sim ? 'Rerouted' : 'Available'}
                  icon={targetAgent?.icon ?? 'antigravity'}
                  tone={sim ? 'teal' : 'ink'}
                  dimmed={!sim}
                  pulse={sim && anim}
                />
              </svg>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>Continuation target:</span>
              <select
                aria-label="Continuation target"
                className="select"
                value={fallbackTarget}
                onChange={(e) => setFallbackTarget(e.target.value as 'antigravity' | 'codex')}
                style={{ height: 28, fontSize: 11.5 }}
              >
                <option value="antigravity">Antigravity (15 MCP tools active)</option>
                <option value="codex">Codex 0.179.0 (15 MCP tools active)</option>
              </select>
            </div>

            <div className="callout callout-teal">
              <strong>No Invented Quota Telemetry</strong>
              Synora never fabricates credit balances, remaining percentages, or reset timers; fallback preserves context package <code>f91d6c86…</code>.
            </div>
          </div>

          <TechInspector
            summary="MCP Snippet & Raw Provider Errors"
            items={[
              ['Selected Agent', selected ? `${selected.name} (${selected.version})` : '—'],
              ['Account Mode', curAccount],
              ['Model', curModel],
              ['Main Brain Policy', mainBrainConfig],
              ['Preserved Package', evidence?.phase03.handoffId ?? demoData.handoffs.live.handoffId],
            ]}
            json={{ mcpConfig: mcpSnippet, observedOpenCodeErrors: openCodeAttempts, liveStatus: status?.agents }}
            defaultOpen={false}
          />
        </aside>
      </div>
    </section>
  )
}
