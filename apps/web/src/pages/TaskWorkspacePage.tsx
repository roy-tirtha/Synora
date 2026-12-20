import { useEffect, useMemo, useState, type JSX } from 'react'
import type { UiBriefingResponse } from '@synora/contracts'
import { ApiClientError, synoraApi } from '../api/client'
import { ProvenanceBadge, TechInspector } from '../components/Common'
import { SynoraIcon } from '../components/Icons'
import {
  IsoMainBrain,
  IsoNode,
  IsoPackage,
  IsoVault,
  IsoWire,
  IsoZone,
} from '../components/IsoPrimitives'
import type { SynoraStore } from '../state/useSynoraStore'

type AgentKey = 'codex' | 'opencode' | 'antigravity'
type ExecMode = 'sequential' | 'parallel'
type SimStatus = 'idle' | 'running' | 'completed' | 'cancelled'

const DEFAULT_AGENT_MODELS: Record<AgentKey, string[]> = {
  codex: ['GPT-6', 'GPT-5.3-Codex'],
  opencode: ['opencode/big-pickle', 'opencode/deepseek-v4.1-flash-free', 'opencode/flint-40b-free'],
  antigravity: ['Gemini 4 Hydrogen', 'Gemini 4 Neon'],
}

function formatError(err: unknown): string {
  if (err instanceof ApiClientError) {
    return err.requestId ? `${err.message} (${err.code} · ${err.requestId})` : `${err.message} (${err.code})`
  }
  if (err instanceof Error) return err.message
  return 'Unexpected error running live briefing.'
}

function buildCliGuidance(agent: AgentKey, model: string, handoffId: string): string {
  if (agent === 'opencode') {
    return `opencode run -m ${model} "Retrieve Geniffy source:${handoffId}, follow verified 5/5 safe-int guard, and POST /api/handoffs/${handoffId}/acknowledge"`
  }
  if (agent === 'codex') {
    return `codex exec "Briefing from synora space, verify source:${handoffId}, and update handoff state"`
  }
  return `Antigravity MCP: call geniffy.briefing + geniffy.fetch_source("${handoffId}") in workspace Synora`
}

export function TaskWorkspacePage({ store }: { store: SynoraStore }): JSX.Element {
  const { demoData, status: liveStatus, evidence, reducedMotion } = store
  const presets = demoData.tasks

  const agentModels = useMemo<Record<AgentKey, string[]>>(() => {
    const map: Record<AgentKey, string[]> = {
      codex: [...DEFAULT_AGENT_MODELS.codex],
      opencode: [...DEFAULT_AGENT_MODELS.opencode],
      antigravity: [...DEFAULT_AGENT_MODELS.antigravity],
    }
    for (const ag of liveStatus?.agents ?? []) {
      if ((ag.id === 'codex' || ag.id === 'opencode' || ag.id === 'antigravity') && ag.models.length > 0) {
        map[ag.id] = ag.models
      }
    }
    return map
  }, [liveStatus])

  const [presetId, setPresetId] = useState<string>(presets[0]?.id ?? 'phase03-ack-fixture')
  const [cue, setCue] = useState<string>(
    presets[0]?.cue ?? 'Validate the synthetic zero-delay retry handoff.',
  )
  const [projectCtx, setProjectCtx] = useState<'synora' | 'alt-403'>('synora')
  const [agent, setAgent] = useState<AgentKey>('opencode')
  const [model, setModel] = useState<string>('opencode/big-pickle')
  const [tools, setTools] = useState<{ geniffy: boolean; repo: boolean; tests: boolean }>({
    geniffy: true,
    repo: true,
    tests: true,
  })
  const [mode, setMode] = useState<ExecMode>('sequential')
  const [simStatus, setSimStatus] = useState<SimStatus>('idle')
  const [tick, setTick] = useState<number>(0)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('stage-pkg')
  const [logs, setLogs] = useState<string[]>([
    'Ready. Run Live Briefing against Geniffy or click Simulate Execution to preview the workflow.',
  ])

  const [briefingResult, setBriefingResult] = useState<UiBriefingResponse | null>(null)
  const [briefingBusy, setBriefingBusy] = useState<boolean>(false)
  const [briefingError, setBriefingError] = useState<string | null>(null)

  const maxTicks = mode === 'sequential' ? 5 : 4

  const buildLogsForTick = (t: number, execMode: ExecMode): string[] => {
    const willHit429 = agent === 'opencode' && execMode === 'sequential'
    if (execMode === 'sequential') {
      const seqLogs = [
        `1. Cue parsed and locked to project context: ${projectCtx === 'synora' ? 'synora / Synora' : 'alt-space (403 guard test)'}`,
        tools.geniffy
          ? '2. Geniffy Vault recalled 5/5 safe-int guard + flagged 2 dead ends (3/5)'
          : '2. Geniffy disabled — starting without shared dead-end guardrails',
        `3. Assembled context package f91d6c86… for ${agent} (${model})`,
        willHit429
          ? `4. Simulated HTTP 429 on ${model} -> context-preserving continuation rerouted to Antigravity`
          : `4. Worker ${agent} executed with ${tools.repo ? 'Repo Read' : 'minimal tools'}${tools.tests ? ' + Test Runner' : ''}`,
        `5. Simulation finished: ${projectCtx === 'alt-403' ? 'Blocked cleanly with 403 scope isolation.' : 'Verified 5/5 guard outcome recorded.'}`,
      ]
      return seqLogs.slice(0, t)
    }
    const parLogs = [
      '1. Coordinator parsed cue and dispatched 3 parallel swarm workers with isolated scopes',
      '2. Worker 1 (Memory): recalled Skill #3138 & 2 dead ends · Worker 2 (Code): checked safe-int guard · Worker 3 (Verify): staged TAP suite',
      '3. All 3 workers completed without file collision; diff & test results aggregated',
      '4. Simulation finished: 5/5 checks verified across parallel swarm fan-in.',
    ]
    return parLogs.slice(0, t)
  }

  useEffect(() => {
    if (simStatus !== 'running') return undefined
    if (reducedMotion) {
      setTick(maxTicks)
      setLogs(buildLogsForTick(maxTicks, mode))
      setSimStatus('completed')
      return undefined
    }

    const timer = window.setInterval(() => {
      if (document.hidden) return
      setTick((prev) => {
        const next = prev + 1
        if (next >= maxTicks) {
          setLogs(buildLogsForTick(maxTicks, mode))
          setSimStatus('completed')
          return maxTicks
        }
        setLogs(buildLogsForTick(next, mode))
        return next
      })
    }, 950)

    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simStatus, mode, maxTicks, reducedMotion, agent, model, projectCtx, tools])

  const handleRunSimulation = () => {
    setSimStatus('running')
    setTick(1)
    setLogs(buildLogsForTick(1, mode))
  }

  const handleCancelSimulation = () => {
    if (simStatus !== 'running') return
    setSimStatus('cancelled')
    setLogs((prev) => [...prev, 'Cancelled by user before completion. Context package remains intact.'])
  }

  const handleResetSimulation = () => {
    setSimStatus('idle')
    setTick(0)
    setLogs(['Ready. Run Live Briefing against Geniffy or click Simulate Execution to preview the workflow.'])
  }

  const handleRunLiveBriefing = async () => {
    const cleanCue = cue.trim()
    if (!cleanCue) return
    setBriefingBusy(true)
    setBriefingError(null)
    setLogs((prev) => [...prev, `→ Dispatching POST /api/ui/briefing for cue: "${cleanCue.slice(0, 64)}…"`])
    try {
      const res = await synoraApi.runBriefing(cleanCue)
      setBriefingResult(res)
      const summaryLine = res.briefing
        ? `✓ Live Briefing (${res.requestId ?? 'geniffy'}): ${res.briefing.slice(0, 180)}`
        : `✓ Live Briefing returned ${res.memories.length} memories, ${res.lessons.length} lessons, ${res.attempts.length} attempts.`
      setLogs((prev) => [...prev, summaryLine])
    } catch (err) {
      const msg = formatError(err)
      setBriefingError(msg)
      setLogs((prev) => [...prev, `⚠ Live Briefing error: ${msg}`])
    } finally {
      setBriefingBusy(false)
    }
  }

  const pct = simStatus === 'idle' ? 0 : Math.round((tick / maxTicks) * 100)
  const fillClass = `p14-progress-fill${simStatus === 'completed' ? ' done' : simStatus === 'cancelled' ? ' warn' : ''}`
  const modelsForAgent = agentModels[agent]
  const anim = simStatus === 'running' && !reducedMotion
  const willHit429 = agent === 'opencode'

  const handoffId = evidence?.phase03.handoffId ?? demoData.handoffs.live.handoffId
  const cliCommand = buildCliGuidance(agent, model, handoffId)

  const assembledPayload = {
    schema: 'synora.handoff.v1',
    simulation: simStatus !== 'idle',
    mode,
    project: projectCtx,
    from: 'synora-composer',
    to: agent,
    model,
    toolsEnabled: (Object.keys(tools) as Array<keyof typeof tools>).filter((k) => tools[k]),
    cue,
    verifiedSolutions: tools.geniffy ? demoData.handoffs.live.verifiedSolutions : [],
    failedAttempts: tools.geniffy ? demoData.handoffs.live.failedAttempts : [],
    liveBriefingRequestId: briefingResult?.requestId,
  }

  return (
    <section className="page p-tasks active" aria-label="Task Workspace">
      <div className="card p14-scroll" style={{ gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="eyebrow">Task Prompt Composer</span>
          <ProvenanceBadge provenance={briefingResult ? 'liveVerified' : 'simulatedDemo'} />
        </div>

        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`f-pill${presetId === p.id ? ' active' : ''}`}
              onClick={() => {
                setSimStatus('idle')
                setTick(0)
                setPresetId(p.id)
                setCue(p.cue)
                setAgent(p.agent)
                setModel(p.model)
                setLogs([`Loaded preset ${p.title}. Run Live Briefing or Simulate Execution.`])
              }}
            >
              {p.title}
            </button>
          ))}
        </div>

        <div className="p14-field">
          <label className="eyebrow" htmlFor="tkCueInput">Task Cue</label>
          <textarea
            id="tkCueInput"
            className="input"
            rows={4}
            style={{ minHeight: 82, fontSize: 11.8, lineHeight: 1.42 }}
            value={cue}
            onChange={(e) => setCue(e.target.value)}
          />
        </div>

        <div className="p14-field">
          <label className="eyebrow" htmlFor="tkProjSel">Project Context</label>
          <select
            id="tkProjSel"
            className="select"
            value={projectCtx}
            onChange={(e) => setProjectCtx(e.target.value as 'synora' | 'alt-403')}
          >
            <option value="synora">Synora (synora · main)</option>
            <option value="alt-403">Alternate Space (403 isolation test)</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 7 }}>
          <div className="p14-field">
            <label className="eyebrow" htmlFor="tkAgentSel">Agent</label>
            <select
              id="tkAgentSel"
              className="select"
              style={{ width: '100%' }}
              value={agent}
              onChange={(e) => {
                const nextAgent = e.target.value as AgentKey
                setAgent(nextAgent)
                setModel(agentModels[nextAgent][0] ?? 'GPT-6')
              }}
            >
              <option value="codex">Codex</option>
              <option value="opencode">OpenCode</option>
              <option value="antigravity">Antigravity</option>
            </select>
          </div>
          <div className="p14-field">
            <label className="eyebrow" htmlFor="tkModelSel">Model</label>
            <select
              id="tkModelSel"
              className="select"
              style={{ width: '100%' }}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {modelsForAgent.map((m) => (
                <option key={m} value={m}>{m.replace('opencode/', '')}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p14-field">
          <span className="eyebrow">MCP Tool Toggles</span>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {([
              ['geniffy', 'Geniffy'],
              ['repo', 'Repo Read'],
              ['tests', 'Test Runner'],
            ] as Array<[keyof typeof tools, string]>).map(([key, label]) => {
              const on = tools[key]
              return (
                <button
                  key={key}
                  type="button"
                  className={`p14-toggle-chip${on ? ' on' : ''}`}
                  onClick={() => setTools((prev) => ({ ...prev, [key]: !prev[key] }))}
                >
                  <SynoraIcon name={on ? 'check' : 'close'} size={11} /> {label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="p14-field">
          <span className="eyebrow">Orchestration Mode</span>
          <div className="p14-seg" style={{ width: '100%' }}>
            <button
              type="button"
              className={`p14-seg-btn coral${mode === 'sequential' ? ' active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setSimStatus('idle')
                setTick(0)
                setMode('sequential')
                setSelectedWorkerId('stage-pkg')
                setLogs(['Switched to Sequential Pipeline mode.'])
              }}
            >
              Sequential
            </button>
            <button
              type="button"
              className={`p14-seg-btn coral${mode === 'parallel' ? ' active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setSimStatus('idle')
                setTick(0)
                setMode('parallel')
                setSelectedWorkerId('stage-coord')
                setLogs(['Switched to Parallel Swarm mode.'])
              }}
            >
              Parallel Swarm
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
          <button
            type="button"
            className="btn btn-sm btn-teal"
            disabled={briefingBusy || !cue.trim()}
            onClick={() => void handleRunLiveBriefing()}
          >
            <SynoraIcon name="brain" size={12} /> {briefingBusy ? 'Running Live Briefing…' : 'Run Live Briefing'}
          </button>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-primary" style={{ flex: 1 }} onClick={handleRunSimulation}>
              <SynoraIcon name="play" size={12} /> Simulate Execution
            </button>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              disabled={simStatus !== 'running'}
              onClick={handleCancelSimulation}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              title="Reset"
              aria-label="Reset simulation"
              onClick={handleResetSimulation}
            >
              <SynoraIcon name="reset" size={12} />
            </button>
          </div>
        </div>
      </div>

      <div className="card graph-surface" style={{ gap: 9, minHeight: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">2.5D Execution Graph</span>
            <h2 className="h2">
              {mode === 'sequential' ? 'Sequential Pipeline & Fallback' : 'Parallel Swarm Worker Fan-Out'}
            </h2>
          </div>
          <span
            className={`tag ${simStatus === 'completed' ? 'tag-teal' : simStatus === 'running' ? 'tag-coral' : 'tag-muted'}`}
          >
            {simStatus} · {pct}%
          </span>
        </div>

        <div className="p14-progress-track">
          <div className={fillClass} style={{ width: `${pct}%` }} />
        </div>

        <div
          className={`iso-stage${simStatus !== 'running' ? ' paused' : ''}`}
          style={{ border: '1px solid var(--line)', background: 'var(--surface)', minHeight: 190 }}
        >
          {mode === 'sequential' ? (
            <svg
              className="iso-svg"
              viewBox="0 0 740 320"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="2.5D Sequential Execution Graph"
            >
              <IsoZone
                x={10}
                y={12}
                w={720}
                h={298}
                label="Sequential Pipeline Simulation"
                badge={simStatus}
                tone={simStatus === 'completed' ? 'teal' : 'coral'}
              />
              <IsoWire d="M 200 92 L 254 92" tone="teal" dimmed={tick < 1} highlighted={tick >= 2} animated={tick >= 2 && anim} />
              <IsoWire d="M 412 92 L 466 92" tone="coral" dimmed={tick < 2} highlighted={tick >= 3} animated={tick >= 3 && anim} />
              <IsoWire
                d="M 558 130 C 558 172, 284 172, 284 214"
                tone={willHit429 ? 'amber' : 'teal'}
                label="dispatch"
                labelX={420}
                labelY={162}
                dimmed={tick < 3}
                highlighted={tick >= 4}
                animated={tick >= 4 && anim}
              />
              <IsoWire
                d="M 386 251 L 514 251"
                tone={willHit429 ? 'coral' : 'teal'}
                label={willHit429 ? '429 fallback' : 'verify'}
                labelX={450}
                labelY={237}
                dimmed={tick < 4}
                highlighted={tick >= 5}
                animated={tick >= 5 && anim}
              />
              <IsoNode
                id="stage-cue"
                x={24}
                y={56}
                w={176}
                h={72}
                title="Task Cue"
                subtitle={projectCtx === 'synora' ? 'synora · Synora' : 'alt-space 403'}
                badge={tick >= 1 ? 'Parsed' : 'Ready'}
                icon="search"
                tone={tick >= 1 ? 'teal' : 'ink'}
                selected={selectedWorkerId === 'stage-cue'}
                pulse={tick === 1 && anim}
                onClick={() => setSelectedWorkerId('stage-cue')}
              />
              <IsoVault
                id="stage-vault"
                x={254}
                y={42}
                w={158}
                h={98}
                title="Geniffy Brief"
                count={tools.geniffy ? '67 MEM' : 'BYPASS'}
                status={tools.geniffy ? 'active' : 'off'}
                tone={tools.geniffy ? 'teal' : 'muted'}
                selected={selectedWorkerId === 'stage-vault'}
                dimmed={!tools.geniffy}
                pulse={tick === 2 && anim}
                onClick={() => setSelectedWorkerId('stage-vault')}
              />
              <IsoPackage
                id="stage-pkg"
                x={466}
                y={48}
                w={184}
                h={82}
                title="Context Package"
                subtitle="f91d6c86…"
                badge={tick >= 3 ? 'Ready' : 'Draft'}
                tone={tick >= 3 ? 'coral' : 'ink'}
                selected={selectedWorkerId === 'stage-pkg'}
                pulse={tick === 3 && anim}
                onClick={() => setSelectedWorkerId('stage-pkg')}
              />
              <IsoNode
                id="stage-agent"
                x={182}
                y={214}
                w={204}
                h={74}
                title={agent === 'codex' ? 'Codex' : agent === 'opencode' ? 'OpenCode' : 'Antigravity'}
                subtitle={model.replace('opencode/', '')}
                badge={willHit429 && tick >= 4 ? '429 Reroute' : tick >= 4 ? 'Running' : 'Assigned'}
                icon={agent}
                tone={willHit429 && tick >= 4 ? 'amber' : tick >= 4 ? 'teal' : 'ink'}
                selected={selectedWorkerId === 'stage-agent'}
                pulse={tick === 4 && anim}
                onClick={() => setSelectedWorkerId('stage-agent')}
              />
              <IsoNode
                id="stage-out"
                x={514}
                y={214}
                w={200}
                h={74}
                title={willHit429 ? 'Continuation' : 'Verified Output'}
                subtitle={projectCtx === 'alt-403' ? '403 isolated' : willHit429 ? 'Antigravity 5/5' : '5/5 TAP pass'}
                badge={tick >= 5 ? 'Done' : 'Waiting'}
                icon={willHit429 ? 'antigravity' : 'check'}
                tone={tick >= 5 ? 'teal' : 'muted'}
                selected={selectedWorkerId === 'stage-out'}
                pulse={tick === 5 && anim}
                onClick={() => setSelectedWorkerId('stage-out')}
              />
            </svg>
          ) : (
            <svg
              className="iso-svg"
              viewBox="0 0 714 316"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="2.5D Parallel Swarm Execution Graph"
            >
              <IsoZone
                x={10}
                y={12}
                w={694}
                h={294}
                label="Parallel Swarm Worker Fan-Out (Simulation)"
                badge={simStatus}
                tone={simStatus === 'completed' ? 'teal' : 'coral'}
              />
              <IsoWire d="M 200 144 C 228 144, 232 66, 260 66" tone="coral" dimmed={tick < 1} highlighted={tick >= 2} animated={tick === 2 && anim} />
              <IsoWire d="M 200 156 L 260 156" tone="coral" dimmed={tick < 1} highlighted={tick >= 2} animated={tick === 2 && anim} />
              <IsoWire d="M 200 168 C 228 168, 232 246, 260 246" tone="coral" dimmed={tick < 1} highlighted={tick >= 2} animated={tick === 2 && anim} />
              <IsoWire d="M 456 66 C 484 66, 488 140, 516 140" tone="teal" dimmed={tick < 3} highlighted={tick >= 3} animated={tick >= 3 && anim} />
              <IsoWire d="M 456 156 L 516 156" tone="teal" dimmed={tick < 3} highlighted={tick >= 3} animated={tick >= 3 && anim} />
              <IsoWire d="M 456 246 C 484 246, 488 172, 516 172" tone="teal" dimmed={tick < 3} highlighted={tick >= 3} animated={tick >= 3 && anim} />

              <IsoMainBrain
                id="stage-coord"
                x={24}
                y={116}
                w={176}
                h={78}
                title="Coordinator"
                subtitle="Fan-out 3 workers"
                badge={tick >= 1 ? 'Active' : 'Ready'}
                tone={tick >= 1 ? 'coral' : 'ink'}
                pinsCount={3}
                selected={selectedWorkerId === 'stage-coord'}
                pulse={tick === 1 && anim}
                onClick={() => setSelectedWorkerId('stage-coord')}
              />
              <IsoNode
                id="worker-1"
                x={260}
                y={32}
                w={196}
                h={68}
                title="Worker 1 · Memory"
                subtitle={tools.geniffy ? 'Skill #3138 + 2 skips' : 'No memory'}
                badge={tick >= 2 ? (tick >= 3 ? 'Done' : 'Active') : 'Queued'}
                icon="worker"
                tone={tick >= 3 ? 'teal' : tick >= 2 ? 'coral' : 'ink'}
                selected={selectedWorkerId === 'worker-1'}
                pulse={tick === 2 && anim}
                onClick={() => setSelectedWorkerId('worker-1')}
              />
              <IsoNode
                id="worker-2"
                x={260}
                y={122}
                w={196}
                h={68}
                title="Worker 2 · Code"
                subtitle={tools.repo ? 'Safe-int guard' : 'Dry run'}
                badge={tick >= 2 ? (tick >= 3 ? 'Done' : 'Active') : 'Queued'}
                icon="worker"
                tone={tick >= 3 ? 'teal' : tick >= 2 ? 'coral' : 'ink'}
                selected={selectedWorkerId === 'worker-2'}
                pulse={tick === 2 && anim}
                onClick={() => setSelectedWorkerId('worker-2')}
              />
              <IsoNode
                id="worker-3"
                x={260}
                y={212}
                w={196}
                h={68}
                title="Worker 3 · Verify"
                subtitle={tools.tests ? '5/5 TAP suite' : 'Static check'}
                badge={tick >= 2 ? (tick >= 3 ? 'Done' : 'Active') : 'Queued'}
                icon="worker"
                tone={tick >= 3 ? 'teal' : tick >= 2 ? 'coral' : 'ink'}
                selected={selectedWorkerId === 'worker-3'}
                pulse={tick === 2 && anim}
                onClick={() => setSelectedWorkerId('worker-3')}
              />
              <IsoPackage
                id="stage-merge"
                x={516}
                y={114}
                w={174}
                h={82}
                title="Merged Result"
                subtitle="5/5 verified · 0 conflicts"
                badge={tick >= 4 ? 'Complete' : 'Waiting'}
                tone={tick >= 4 ? 'teal' : 'muted'}
                selected={selectedWorkerId === 'stage-merge'}
                pulse={tick === 4 && anim}
                onClick={() => setSelectedWorkerId('stage-merge')}
              />
            </svg>
          )}
        </div>

        <div className="callout callout-teal" style={{ padding: '7px 10px' }}>
          <strong>Remote Dispatch via CLI &amp; MCP (Browser-Safe Boundary)</strong>
          <div className="mono" style={{ fontSize: 10.5, marginTop: 2, wordBreak: 'break-all' }}>
            {cliCommand}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--muted)' }}>
          <span>Live Briefing queries Geniffy directly; execution dispatch runs via CLI &amp; MCP</span>
          <span className="mono">Selected: {selectedWorkerId}</span>
        </div>
      </div>

      <aside className="right-rail">
        <div className="card" style={{ gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow">Shared Memory Guardrails</span>
            <span className={`tag ${tools.geniffy ? 'tag-teal' : 'tag-amber'}`}>
              {tools.geniffy ? 'Attached' : 'Bypassed'}
            </span>
          </div>
          {briefingResult ? (
            <>
              <div className="mini-row hl">
                <span>Live Briefing Memories</span>
                <span>{briefingResult.memories.length} hits</span>
              </div>
              <div className="mini-row">
                <span>Lessons / Failed Attempts</span>
                <span>{briefingResult.lessons.length} / {briefingResult.attempts.length}</span>
              </div>
            </>
          ) : (
            <>
              <div className="mini-row hl">
                <span>Verified · Safe-int zero guard</span>
                <span>5/5</span>
              </div>
              <div className="mini-row">
                <span>Skipped · Nullish &amp; Math.max clamp</span>
                <span>2 × 3/5</span>
              </div>
            </>
          )}
          {briefingError ? (
            <div className="callout callout-amber">
              <strong>Live Briefing Unavailable</strong>
              {briefingError}
            </div>
          ) : null}
        </div>

        <div className="card" style={{ gap: 8, flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow">Output Console</span>
            <ProvenanceBadge provenance={briefingResult ? 'liveVerified' : 'simulatedDemo'} />
          </div>
          <div className="p14-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
            {logs.map((line, idx) => (
              <div
                key={idx}
                className="mini-row"
                style={{ fontFamily: 'var(--sans)', fontSize: 11.8, lineHeight: 1.38, justifyContent: 'flex-start' }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>

        <TechInspector
          summary="Context Package Payload & Trace"
          items={[
            ['Mode', mode],
            ['Project Context', projectCtx],
            ['Target Agent', `${agent} / ${model}`],
            ['Live Briefing Req', briefingResult?.requestId ?? '—'],
          ]}
          json={{ payload: assembledPayload, liveBriefing: briefingResult ?? undefined }}
          defaultOpen={false}
        />
      </aside>
    </section>
  )
}
