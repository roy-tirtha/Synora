import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import { PlaybackBar, ProvenanceBadge, TechInspector } from '../components/Common'
import { SynoraIcon, type IconName } from '../components/Icons'
import {
  IsoGate,
  IsoMainBrain,
  IsoNode,
  IsoPackage,
  IsoVault,
  IsoWire,
  IsoZone,
  type IsoTone,
} from '../components/IsoPrimitives'
import type { ProvenanceKey, SynoraStore } from '../state/useSynoraStore'

type NodeKind = 'node' | 'brain' | 'vault' | 'pkg' | 'gate'

interface WorkspaceNode {
  id: string
  kind: NodeKind
  x: number
  y: number
  w: number
  h: number
  title: string
  subtitle?: string
  badge: string
  icon?: IconName
  tone: IsoTone
  count?: string
  status?: string
  provenance: ProvenanceKey
  humanTitle: string
  explanation: string
  changes: string[]
  raw: unknown
}

interface WireSpec {
  id: string
  from: string
  to: string
  tone: IsoTone
  label?: string
  dashed?: boolean
  d: string
}

const VB_W = 930
const VB_H = 480
const MIN_SCALE = 0.55
const MAX_SCALE = 2.15

const WIRES: WireSpec[] = [
  { id: 'w-codex-brain', from: 'codex', to: 'brain', tone: 'teal', label: 'task + capture', d: 'M 226 91 C 286 91, 296 93, 356 93' },
  { id: 'w-brain-vault', from: 'brain', to: 'vault', tone: 'teal', label: 'briefing', d: 'M 458 132 L 458 174' },
  { id: 'w-vault-pkg', from: 'vault', to: 'pkg', tone: 'coral', label: '5/5 + 2 skips', d: 'M 458 276 L 458 334' },
  { id: 'w-brain-pkg', from: 'brain', to: 'pkg', tone: 'ink', d: 'M 356 108 C 314 136, 314 344, 358 362' },
  { id: 'w-pkg-opencode', from: 'pkg', to: 'opencode', tone: 'amber', label: 'f91d6c86…', d: 'M 358 377 C 282 377, 292 195, 226 195' },
  { id: 'w-pkg-antigravity', from: 'pkg', to: 'antigravity', tone: 'coral', label: 'reroute', dashed: true, d: 'M 358 394 C 296 394, 292 299, 226 299' },
  { id: 'w-opencode-mcp', from: 'opencode', to: 'mcp', tone: 'teal', d: 'M 226 176 C 310 152, 608 152, 696 91' },
  { id: 'w-antigravity-mcp', from: 'antigravity', to: 'mcp', tone: 'teal', dashed: true, d: 'M 226 286 C 330 286, 610 156, 696 106' },
  { id: 'w-brain-github', from: 'brain', to: 'github', tone: 'teal', label: 'verified', d: 'M 560 96 C 626 96, 634 195, 696 195' },
  { id: 'w-pkg-sqlite', from: 'pkg', to: 'sqlite', tone: 'ink', label: 'seq #1', d: 'M 558 368 C 624 368, 632 299, 696 299' },
  { id: 'w-vault-gate', from: 'vault', to: 'gate', tone: 'amber', label: 'correction', dashed: true, d: 'M 546 232 C 622 252, 632 409, 700 409' },
]

function clampScale(s: number): number {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, s))
}

function agentTone(status: string): IsoTone {
  if (status === 'quota-blocked') return 'amber'
  if (status === 'connected' || status === 'active') return 'teal'
  return 'muted'
}

function agentBadge(status: string): string {
  if (status === 'quota-blocked') return 'Quota Blocked'
  if (status === 'connected') return 'Connected'
  if (status === 'active') return 'Active'
  if (status === 'unverified') return 'Unverified'
  return 'Planned'
}

export function WorkspacePage({ store }: { store: SynoraStore }): JSX.Element {
  const { demoData, status, activity, evidence, reducedMotion, setPage } = store
  const demoSteps = demoData.demoSteps

  const [mode, setMode] = useState<'live' | 'demo'>('demo')
  const [stepIdx, setStepIdx] = useState<number>(0)
  const [playing, setPlaying] = useState<boolean>(false)
  const [speed, setSpeed] = useState<number>(1)
  const [selectedNodeId, setSelectedNodeId] = useState<string>('pkg')
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [inspectNodeOverride, setInspectNodeOverride] = useState<boolean>(false)

  const [transform, setTransform] = useState({ scale: 1, tx: 0, ty: 0 })
  const [dragging, setDragging] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, origTx: 0, origTy: 0 })

  const latestActivity = activity.length > 0 ? activity[activity.length - 1] : undefined
  const liveAgentsMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof status>['agents'][number]>()
    for (const ag of status?.agents ?? []) {
      map.set(ag.id, ag)
    }
    return map
  }, [status])

  const nodes = useMemo<Record<string, WorkspaceNode>>(() => {
    const codexLive = liveAgentsMap.get('codex')
    const opencodeLive = liveAgentsMap.get('opencode')
    const agLive = liveAgentsMap.get('antigravity')
    const grokLive = liveAgentsMap.get('grok-build')

    const spaceName = status?.provider.space ?? demoData.workspace.space
    const projectName = status?.provider.project ?? demoData.workspace.project
    const providerState = status?.provider.state ?? 'ready'
    const repoLabel = status?.repo
      ? `${status.repo.owner}/${status.repo.name}`
      : demoData.workspace.repo
    const branchSha = status?.repo
      ? `${status.repo.branch} · ${status.repo.headSha.slice(0, 7)}`
      : `${demoData.workspace.branch} · ${demoData.workspace.headCommit}`

    const activeHandoffId = latestActivity?.handoffId ?? evidence?.phase03.handoffId ?? demoData.handoffs.live.handoffId
    const activeHandoffShort = `${activeHandoffId.slice(0, 8)}…`
    const activeHandoffState = latestActivity?.state ?? demoData.handoffs.live.state
    const sqliteCount = status?.sqlite.eventCount ?? (activity.length || 1)
    const sqliteConfigured = status?.sqlite.configured ?? true

    return {
      codex: {
        id: 'codex',
        kind: 'node',
        x: 30,
        y: 54,
        w: 196,
        h: 74,
        title: 'Codex',
        subtitle: `v${codexLive?.version ?? '0.179.0'} · ${codexLive?.mcpToolsCount ?? 15} tools`,
        badge: codexLive ? agentBadge(codexLive.status) : 'Sender',
        icon: 'codex',
        tone: codexLive ? agentTone(codexLive.status) : 'teal',
        provenance: 'liveVerified',
        humanTitle: 'Codex Coding Agent',
        explanation: codexLive?.note ?? 'Captures verified solutions and failed approaches directly through shared memory tools, then hands off unfinished tasks cleanly.',
        changes: [
          'Recorded safe-integer zero guard (5/5 pass)',
          'Flagged 2 failed 3/5 approaches to skip',
          `Registered ${activeHandoffState} handoff ${activeHandoffShort} for OpenCode`,
        ],
        raw: codexLive ?? demoData.agents[0],
      },
      opencode: {
        id: 'opencode',
        kind: 'node',
        x: 30,
        y: 158,
        w: 196,
        h: 74,
        title: 'OpenCode',
        subtitle: `v${opencodeLive?.version ?? '2.4.2'} · 429 limit`,
        badge: opencodeLive ? agentBadge(opencodeLive.status) : 'Quota Blocked',
        icon: 'opencode',
        tone: opencodeLive ? agentTone(opencodeLive.status) : 'amber',
        provenance: 'liveVerified',
        humanTitle: 'OpenCode Coding Agent',
        explanation: opencodeLive?.note ?? 'Connected to all 15 shared memory tools, but free-tier model routing hit provider rate limits before executing tools.',
        changes: [
          'Passed 5/5 in earlier matched Phase 02 benchmark',
          'Current resume blocked by HTTP 429 / no-route',
          `Handoff ${activeHandoffShort} stays intact and ${activeHandoffState} in storage`,
        ],
        raw: { agent: opencodeLive ?? demoData.agents[1], models: demoData.opencodeModels },
      },
      antigravity: {
        id: 'antigravity',
        kind: 'node',
        x: 30,
        y: 262,
        w: 196,
        h: 74,
        title: 'Antigravity',
        subtitle: `v${agLive?.version ?? '2.41.1'} · local MCP`,
        badge: agLive ? agentBadge(agLive.status) : 'Active',
        icon: 'antigravity',
        tone: agLive ? agentTone(agLive.status) : 'teal',
        provenance: 'liveVerified',
        humanTitle: 'Antigravity Workspace Agent',
        explanation: agLive?.note ?? 'IDE agent connected to the shared project space. Recovers prior context and acts as an available continuation target in simulation.',
        changes: [
          `${agLive?.mcpToolsCount ?? 15} shared memory tools active via plugin`,
          'Verified cross-client recall of corrected rules',
          'Ready target for simulated continuation',
        ],
        raw: agLive ?? demoData.agents[2],
      },
      grok: {
        id: 'grok',
        kind: 'node',
        x: 30,
        y: 366,
        w: 196,
        h: 74,
        title: 'Grok Build',
        subtitle: `v${grokLive?.version ?? '3.35.4'} · local app`,
        badge: grokLive ? agentBadge(grokLive.status) : 'Unverified',
        icon: 'grok',
        tone: 'muted',
        provenance: 'unavailablePlanned',
        humanTitle: 'Grok Build (Adapter Planned)',
        explanation: grokLive?.note ?? 'Desktop binary is present locally, but its CLI and shared memory adapter are not yet configured or verified.',
        changes: [
          'Honest status: unverified receive/collect',
          'No fabricated readiness or secret tokens',
        ],
        raw: grokLive ?? demoData.agents[3],
      },
      brain: {
        id: 'brain',
        kind: 'brain',
        x: 356,
        y: 54,
        w: 204,
        h: 78,
        title: 'Main Brain',
        subtitle: `${spaceName} · ${providerState}`,
        badge: providerState === 'ready' ? 'Isolated' : providerState,
        tone: providerState === 'ready' ? 'teal' : 'amber',
        provenance: 'liveVerified',
        humanTitle: 'Synora Main Brain',
        explanation: 'Coordinates task cues, checks project space boundaries, queries Geniffy Vault before edits, and routes context packages across agents.',
        changes: [
          `Project scope locked to ${spaceName} / ${projectName} (alt-space 403)`,
          `Provider state: ${providerState}${status?.provider.requestId ? ` (${status.provider.requestId.slice(0, 8)}…)` : ''}`,
          'Preserves context package on model quota failures',
        ],
        raw: status?.provider ?? demoData.workspace,
      },
      vault: {
        id: 'vault',
        kind: 'vault',
        x: 370,
        y: 174,
        w: 176,
        h: 102,
        title: 'Geniffy Vault',
        count: `${demoData.memoryStats.total} MEM`,
        status: spaceName,
        badge: `${demoData.memoryStats.total} MEM`,
        tone: providerState === 'ready' ? 'teal' : 'amber',
        provenance: 'liveVerified',
        humanTitle: 'Geniffy Shared Memory Vault',
        explanation: 'Authoritative shared memory store holding project memories, learned sources, Skill #3138, and traceable correction history.',
        changes: [
          `1 stale memory struck (#${demoData.correction.oldId}) → #${demoData.correction.newIds.join(' & #')} active`,
          'Briefing & search recall verified across clients',
          '3 distinct scoped keys with 0 browser exposure',
        ],
        raw: { stats: demoData.memoryStats, review: demoData.review, correction: demoData.correction },
      },
      pkg: {
        id: 'pkg',
        kind: 'pkg',
        x: 358,
        y: 334,
        w: 200,
        h: 86,
        title: 'Context Package',
        subtitle: `${activeHandoffShort} · 5/5 Guard`,
        badge: activeHandoffState,
        tone: activeHandoffState === 'completed' ? 'teal' : activeHandoffState === 'failed' ? 'amber' : 'coral',
        provenance: 'liveVerified',
        humanTitle: 'Portable Handoff Context Package',
        explanation: 'Self-contained transfer bundle carrying the verified safe-int solution, two flagged dead ends to avoid, and next continuation steps.',
        changes: [
          `Sender: ${latestActivity?.agent ?? demoData.handoffs.live.from} → Recipient: ${latestActivity?.recipient ?? demoData.handoffs.live.to}`,
          'SHA-256 digest locked against tampering',
          `Live SQLite state: ${activeHandoffState}`,
        ],
        raw: latestActivity ?? demoData.handoffs.live,
      },
      mcp: {
        id: 'mcp',
        kind: 'node',
        x: 696,
        y: 54,
        w: 196,
        h: 74,
        title: 'MCP Tools',
        subtitle: `${demoData.workspace.mcpToolsCount} shared memory ops`,
        badge: 'Streamable',
        icon: 'mcp',
        tone: 'teal',
        provenance: 'liveVerified',
        humanTitle: 'Geniffy MCP Tool Surface',
        explanation: 'Provides briefing, semantic search, memory fetch, capture, and correction tools uniformly to authorized coding agents.',
        changes: [
          '15 tools verified on Codex, OpenCode & Antigravity',
          'Credentials stay in server/agent environment only',
        ],
        raw: { mcpToolsCount: demoData.workspace.mcpToolsCount, transport: 'Streamable HTTP', endpoint: 'https://api.geniffy.com/mcp' },
      },
      github: {
        id: 'github',
        kind: 'node',
        x: 696,
        y: 158,
        w: 196,
        h: 74,
        title: 'GitHub Repo',
        subtitle: repoLabel,
        badge: `${demoData.workspace.unitTestsPassing}/43 Pass`,
        icon: 'github',
        tone: 'teal',
        provenance: 'liveVerified',
        humanTitle: 'Verified GitHub Codebase',
        explanation: 'Source repository holding API, SQLite handoff store, contracts, and automated tests with zero secret scan findings.',
        changes: [
          `${demoData.workspace.unitTestsPassing} automated tests passing`,
          `Branch ${branchSha}`,
          `Gitleaks (${demoData.workspace.gitleaksFindings}) & npm audit (${demoData.workspace.npmAuditVulns}) clean`,
        ],
        raw: status?.repo ?? { repo: demoData.workspace.repo, branch: demoData.workspace.branch, head: demoData.workspace.headCommit },
      },
      sqlite: {
        id: 'sqlite',
        kind: 'node',
        x: 696,
        y: 262,
        w: 196,
        h: 74,
        title: 'SQLite Store',
        subtitle: `Seq #${sqliteCount} · strict index`,
        badge: sqliteConfigured ? 'Durable' : 'Offline',
        icon: 'sqlite',
        tone: sqliteConfigured ? 'ink' : 'amber',
        provenance: 'liveVerified',
        humanTitle: 'Local SQLite Handoff Index',
        explanation: 'Durable local state machine enforcing valid handoff transitions, idempotent replays, and conflict protection.',
        changes: [
          `${sqliteCount} sequence row(s) recorded (${activeHandoffState})`,
          'Idempotent replay returns 200; conflicts return 409',
          'Digest verified against Geniffy source',
        ],
        raw: { sqlite: status?.sqlite ?? { configured: true, eventCount: 1 }, latestActivity: latestActivity ?? null },
      },
      gate: {
        id: 'gate',
        kind: 'gate',
        x: 700,
        y: 366,
        w: 188,
        h: 86,
        title: 'Human Gate',
        badge: `${demoData.review.openFindingsCount} Open`,
        tone: 'amber',
        provenance: 'liveVerified',
        humanTitle: 'Human Review & Correction Gate',
        explanation: 'Enforces human oversight on memory corrections and approval workflows without ever fabricating approvals in the UI.',
        changes: [
          `review_first is ${String(demoData.review.reviewFirst)} with ${demoData.review.openFindingsCount} open findings`,
          `Human correction struck #${demoData.correction.oldId} cleanly`,
          'Never auto-approves gated decisions',
        ],
        raw: demoData.review,
      },
    }
  }, [activity.length, demoData, evidence, latestActivity, liveAgentsMap, status])

  // Stop timer when reducedMotion is enabled
  useEffect(() => {
    if (reducedMotion && playing) {
      setPlaying(false)
    }
  }, [reducedMotion, playing])

  // Pause playback when tab is hidden
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && playing) {
        setPlaying(false)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [playing])

  // Speed-controlled playback loop
  useEffect(() => {
    if (!playing || mode !== 'demo' || reducedMotion) return undefined
    const intervalMs = Math.max(450, Math.round(2800 / speed))
    const timer = window.setInterval(() => {
      if (document.hidden) return
      setStepIdx((prev) => {
        if (prev < demoSteps.length - 1) {
          const nextIdx = prev + 1
          const nextStep = demoSteps[nextIdx]
          const nextPulse = nextStep?.pulseNodes[0]
          if (nextPulse) {
            setSelectedNodeId(nextPulse)
          }
          return nextIdx
        }
        setPlaying(false)
        return prev
      })
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [playing, mode, speed, reducedMotion, demoSteps])

  const fitDiagram = useCallback(() => {
    setTransform({ scale: 1, tx: 0, ty: 0 })
  }, [])

  const zoomBy = useCallback((factor: number, cx = VB_W / 2, cy = VB_H / 2) => {
    setTransform((prev) => {
      const next = clampScale(prev.scale * factor)
      if (next === prev.scale) return prev
      const ratio = next / prev.scale
      return {
        scale: next,
        tx: cx - (cx - prev.tx) * ratio,
        ty: cy - (cy - prev.ty) * ratio,
      }
    })
  }, [])

  const focusNode = useCallback((node: WorkspaceNode | undefined) => {
    if (!node) {
      fitDiagram()
      return
    }
    const targetScale = clampScale(Math.min(1.45, Math.min((VB_W * 0.45) / node.w, (VB_H * 0.45) / node.h)))
    const cx = node.x + node.w / 2
    const cy = node.y + node.h / 2
    setTransform({
      scale: targetScale,
      tx: VB_W / 2 - cx * targetScale,
      ty: VB_H / 2 - cy * targetScale,
    })
  }, [fitDiagram])

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origTx: transform.tx,
      origTy: transform.ty,
    }
    setDragging(true)
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag.active || !stageRef.current) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true
    if (!drag.moved) return
    const rect = stageRef.current.getBoundingClientRect()
    const scaleFit = Math.min(rect.width / VB_W, rect.height / VB_H) || 1
    setTransform((prev) => ({
      ...prev,
      tx: drag.origTx + dx / scaleFit,
      ty: drag.origTy + dy / scaleFit,
    }))
  }

  const handlePointerUp = () => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    setDragging(false)
    window.setTimeout(() => {
      dragRef.current.moved = false
    }, 0)
  }

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (!stageRef.current) return
    const rect = stageRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const scaleFit = Math.min(rect.width / VB_W, rect.height / VB_H)
    const offX = (rect.width - VB_W * scaleFit) / 2
    const offY = (rect.height - VB_H * scaleFit) / 2
    const px = (e.clientX - rect.left - offX) / scaleFit
    const py = (e.clientY - rect.top - offY) / scaleFit
    zoomBy(e.deltaY < 0 ? 1.12 : 0.89, px, py)
  }

  const currentStep = demoSteps[stepIdx] ?? demoSteps[0]
  const activeStep = mode === 'demo' ? currentStep : undefined
  const activeNodeSet = useMemo(() => (activeStep ? new Set(activeStep.activeNodes) : null), [activeStep])
  const activeWireSet = useMemo(() => (activeStep ? new Set(activeStep.activeWires) : null), [activeStep])
  const pulseNodeSet = useMemo(
    () => (activeStep ? new Set(activeStep.pulseNodes) : new Set(['pkg'])),
    [activeStep],
  )

  const hoverConnectivity = useMemo(() => {
    if (!hoveredNodeId) return null
    const connNodes = new Set<string>([hoveredNodeId])
    const connWires = new Set<string>()
    for (const w of WIRES) {
      if (w.from === hoveredNodeId || w.to === hoveredNodeId) {
        connWires.add(w.id)
        connNodes.add(w.from)
        connNodes.add(w.to)
      }
    }
    return { connNodes, connWires }
  }, [hoveredNodeId])

  const selectedNode = nodes[selectedNodeId] ?? nodes.pkg
  const showNodeInRail = mode === 'live' || inspectNodeOverride || !activeStep

  const railTitle = showNodeInRail ? (selectedNode?.humanTitle ?? 'Context Package') : activeStep.title
  const railEyebrow = showNodeInRail
    ? `Selected Node · ${selectedNode?.title ?? 'Node'}`
    : `Demo Step ${activeStep.step} of ${demoSteps.length}`
  const railProvenance: ProvenanceKey = showNodeInRail
    ? (selectedNode?.provenance ?? 'liveVerified')
    : activeStep.provenance
  const railSummary = showNodeInRail ? (selectedNode?.explanation ?? '') : activeStep.summary
  const railBullets = showNodeInRail ? (selectedNode?.changes ?? []) : activeStep.whatChanged
  const railRaw = showNodeInRail ? selectedNode?.raw : activeStep.rawJson

  const kvPairs: Array<[string, string | number | boolean | null | undefined]> = showNodeInRail
    ? [
        ['Node ID', selectedNode?.id],
        ['Space', `${status?.provider.space ?? demoData.workspace.space} / ${status?.provider.project ?? demoData.workspace.project}`],
        ['Status', selectedNode?.badge],
      ]
    : [
        ['Step ID', activeStep.id],
        ['Active Nodes', activeStep.activeNodes.join(', ')],
        ['Handoff Ref', evidence?.phase03.handoffId ?? demoData.handoffs.live.handoffId],
      ]

  const repoDisplay = status?.repo
    ? `${status.repo.owner}/${status.repo.name} · ${status.repo.branch}`
    : `${demoData.workspace.repo} · ${demoData.workspace.branch}`

  const spaceDisplay = status?.provider.space ?? demoData.workspace.space
  const bench = demoData.benchmark

  return (
    <section className="page p-workspace active" aria-label="Workspace Architecture">
      <div className="center-col">
        <div className="canvas graph-surface">
          <div className="canvas-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="project-pill">
                <span className="pill-menu">
                  <SynoraIcon name="layers" size={13} />
                </span>
                <span>{status?.provider.project ?? 'Synora'}</span>
                <span style={{ color: 'var(--line-2)', fontWeight: 400 }}>|</span>
                <span className="mono" style={{ color: 'var(--muted)', fontSize: 11, fontWeight: 600 }}>
                  {repoDisplay}
                </span>
              </div>

              <div className="p14-seg" role="group" aria-label="Canvas mode">
                <button
                  type="button"
                  className={`p14-seg-btn${mode === 'live' ? ' active' : ''}`}
                  onClick={() => {
                    setPlaying(false)
                    setMode('live')
                    setInspectNodeOverride(false)
                  }}
                >
                  Live Snapshot
                </button>
                <button
                  type="button"
                  className={`p14-seg-btn coral${mode === 'demo' ? ' active' : ''}`}
                  onClick={() => {
                    setPlaying(false)
                    setMode('demo')
                    setInspectNodeOverride(false)
                  }}
                >
                  10-Step Demo
                </button>
              </div>
            </div>

            <div className="legend">
              <span><span className="dot dot-teal" /> Verified</span>
              <span><span className="dot dot-coral" /> Active Handoff</span>
              <span><span className="dot dot-amber" /> Rate Limit / Gate</span>
              <span><span className="dot dot-muted" /> Planned</span>
            </div>
          </div>

          <div
            ref={stageRef}
            className={`iso-stage${dragging ? ' dragging' : ''}${!playing && mode === 'demo' ? ' paused' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
          >
            <svg
              className="iso-svg"
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Synora 2.5D Architecture Stage"
            >
              <g
                className="iso-viewport"
                transform={`translate(${transform.tx.toFixed(1)},${transform.ty.toFixed(1)}) scale(${transform.scale.toFixed(3)})`}
              >
                <IsoZone x={14} y={18} w={228} h={444} label="Coding Agents" badge="4 Mapped" tone="teal" />
                <IsoZone x={270} y={18} w={376} h={444} label="Main Brain & Shared Memory" badge={spaceDisplay} tone="teal" />
                <IsoZone x={674} y={18} w={240} h={444} label="Tools & Gates" badge="Local + MCP" tone="ink" />

                {WIRES.map((w) => {
                  const isHoveredConn = hoverConnectivity ? hoverConnectivity.connWires.has(w.id) : false
                  const isStepWire = activeWireSet ? activeWireSet.has(w.id) : false
                  const dimmed = hoverConnectivity
                    ? !isHoveredConn
                    : activeWireSet
                      ? !isStepWire
                      : false
                  const highlighted = hoverConnectivity ? isHoveredConn : isStepWire
                  const animated = !reducedMotion && (
                    hoverConnectivity
                      ? isHoveredConn
                      : activeWireSet
                        ? isStepWire
                        : (w.id === 'w-vault-pkg' || w.id === 'w-pkg-opencode')
                  )

                  let wireTone = w.tone
                  if (activeStep?.id === 'hit-429-limit' && w.id === 'w-pkg-opencode') wireTone = 'amber'
                  if (activeStep?.id === 'continuation-reroute' && w.id === 'w-pkg-antigravity') wireTone = 'coral'

                  return (
                    <IsoWire
                      key={w.id}
                      id={w.id}
                      d={w.d}
                      from={w.from}
                      to={w.to}
                      tone={wireTone}
                      label={w.label}
                      dashed={w.dashed}
                      dimmed={dimmed}
                      highlighted={highlighted}
                      animated={animated}
                      speed={speed}
                    />
                  )
                })}

                {Object.values(nodes).map((n) => {
                  const dimmed = hoverConnectivity
                    ? !hoverConnectivity.connNodes.has(n.id)
                    : activeNodeSet
                      ? !activeNodeSet.has(n.id)
                      : false
                  const selected = selectedNodeId === n.id
                  const pulse = !dimmed && pulseNodeSet.has(n.id) && !reducedMotion

                  const handleSelect = () => {
                    if (dragRef.current.moved) return
                    setSelectedNodeId(n.id)
                    setInspectNodeOverride(true)
                  }

                  const common = {
                    id: n.id,
                    x: n.x,
                    y: n.y,
                    w: n.w,
                    h: n.h,
                    selected,
                    dimmed,
                    pulse,
                    onClick: handleSelect,
                    onMouseEnter: () => setHoveredNodeId(n.id),
                    onMouseLeave: () => setHoveredNodeId(null),
                  }

                  if (n.kind === 'brain') {
                    return (
                      <IsoMainBrain
                        key={n.id}
                        {...common}
                        title={n.title}
                        subtitle={n.subtitle}
                        badge={n.badge}
                        tone={n.tone}
                        pinsCount={5}
                      />
                    )
                  }
                  if (n.kind === 'vault') {
                    return (
                      <IsoVault
                        key={n.id}
                        {...common}
                        title={n.title}
                        count={n.count}
                        status={n.status}
                        tone={n.tone}
                      />
                    )
                  }
                  if (n.kind === 'pkg') {
                    return (
                      <IsoPackage
                        key={n.id}
                        {...common}
                        title={n.title}
                        subtitle={n.subtitle}
                        badge={n.badge}
                        tone={n.tone}
                      />
                    )
                  }
                  if (n.kind === 'gate') {
                    return (
                      <IsoGate
                        key={n.id}
                        {...common}
                        title={n.title}
                        badge={n.badge}
                        tone={n.tone}
                      />
                    )
                  }
                  return (
                    <IsoNode
                      key={n.id}
                      {...common}
                      title={n.title}
                      subtitle={n.subtitle}
                      badge={n.badge}
                      icon={n.icon}
                      tone={n.tone}
                    />
                  )
                })}
              </g>
            </svg>
          </div>

          <div className="canvas-footer">
            <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              Drag to pan · Scroll to zoom · Click any 2.5D node to inspect
            </span>
            <div className="hud-pill">
              <button type="button" className="hud-btn" onClick={() => zoomBy(0.85)} title="Zoom out" aria-label="Zoom out">
                <SynoraIcon name="zoomOut" size={13} />
              </button>
              <span className="hud-btn" style={{ cursor: 'default' }}>
                {Math.round(transform.scale * 100)}%
              </span>
              <button type="button" className="hud-btn" onClick={() => zoomBy(1.18)} title="Zoom in" aria-label="Zoom in">
                <SynoraIcon name="zoomIn" size={13} />
              </button>
              <button type="button" className="hud-btn" onClick={fitDiagram} title="Fit diagram">
                <SynoraIcon name="fit" size={12} /> Fit
              </button>
              <button type="button" className="hud-btn" onClick={() => focusNode(selectedNode)} title="Focus selected node">
                Focus
              </button>
            </div>
          </div>
        </div>

        <PlaybackBar
          playing={playing}
          onPlay={() => {
            if (reducedMotion) return
            setMode('demo')
            setInspectNodeOverride(false)
            if (stepIdx >= demoSteps.length - 1) {
              setStepIdx(0)
            }
            setPlaying(true)
          }}
          onPause={() => setPlaying(false)}
          onPrev={() => {
            setPlaying(false)
            setMode('demo')
            setInspectNodeOverride(false)
            setStepIdx((prev) => Math.max(0, prev - 1))
          }}
          onNext={() => {
            setPlaying(false)
            setMode('demo')
            setInspectNodeOverride(false)
            setStepIdx((prev) => Math.min(demoSteps.length - 1, prev + 1))
          }}
          onReplay={() => {
            setMode('demo')
            setInspectNodeOverride(false)
            setStepIdx(0)
            if (!reducedMotion) setPlaying(true)
          }}
          onReset={() => {
            setPlaying(false)
            setMode('demo')
            setInspectNodeOverride(false)
            setStepIdx(0)
            setSelectedNodeId('pkg')
            fitDiagram()
          }}
          currentStep={mode === 'live' ? -1 : stepIdx}
          totalSteps={demoSteps.length}
          onSelectStep={(idx) => {
            setPlaying(false)
            setMode('demo')
            setInspectNodeOverride(false)
            setStepIdx(idx)
          }}
          stepTitles={demoSteps.map((s) => s.title)}
          speed={speed}
          onChangeSpeed={(s) => setSpeed(s)}
          statusText={
            mode === 'live'
              ? `Live Snapshot (${status?.provider.state ?? 'offline'})`
              : `Step ${stepIdx + 1}/${demoSteps.length} · ${currentStep?.title ?? ''}`
          }
        />
      </div>

      <aside className="right-rail">
        <div className="card" style={{ gap: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span className="eyebrow">{railEyebrow}</span>
            <ProvenanceBadge provenance={railProvenance} />
          </div>
          <h2 className="h2">{railTitle}</h2>
          <p className="p-sm">{railSummary}</p>

          {!showNodeInRail && activeStep?.id === 'hit-429-limit' ? (
            <div className="callout callout-amber">
              <strong>Live Quota Block</strong>
              OpenCode models hit rate limits before calling any tool; the handoff remains safely pending with zero fabricated receipts.
            </div>
          ) : null}

          {!showNodeInRail && activeStep?.id === 'continuation-reroute' ? (
            <div className="callout callout-coral">
              <strong>Simulation Preview</strong>
              Context package <code>f91d6c86…</code> transfers intact to an available agent without inventing credit balances or reset timers.
            </div>
          ) : null}

          {!showNodeInRail && activeStep?.id === 'compare-benchmark' ? (
            <div className="p14-bench-grid">
              <div className="metric-chip">
                <span className="chip-label">MEMORY OFF</span>
                <span className="chip-value">{bench.memoryOff.wallTimeSec}s · 5/5</span>
              </div>
              <div className="metric-chip focus">
                <span className="chip-label">MEMORY ON</span>
                <span className="chip-value">{bench.memoryOn.wallTimeSec}s · 5/5</span>
              </div>
            </div>
          ) : null}

          {showNodeInRail && selectedNode?.id === 'opencode' ? (
            <div className="callout callout-amber">
              <strong>Provider Rate Limit Observed</strong>
              All 15 shared memory tools are healthy, while free-tier models returned no-route or HTTP 429.
            </div>
          ) : null}

          {mode === 'live' && status?.provider && status.provider.state !== 'ready' ? (
            <div className="callout callout-amber">
              <strong>Geniffy Provider {status.provider.state}</strong>
              {status.provider.message ?? 'Live provider key is unconfigured or unreachable; SQLite & repo telemetry remain live.'}
            </div>
          ) : null}

          {showNodeInRail && mode === 'demo' ? (
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => setInspectNodeOverride(false)}
            >
              <SynoraIcon name="prev" size={13} /> Back to Step {stepIdx + 1}
            </button>
          ) : null}
        </div>

        <div className="card" style={{ gap: 8 }}>
          <span className="eyebrow">What Changed</span>
          <ul className="p14-bullets">
            {railBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, marginTop: 2 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setPage('memory')}>
              <SynoraIcon name="layers" size={13} /> Explore Memory
            </button>
            <button type="button" className="btn btn-sm btn-sage" onClick={() => setPage('agents')}>
              <SynoraIcon name="branch" size={13} /> Quota Fallback
            </button>
          </div>
        </div>

        <TechInspector
          summary="Technical Details & Raw JSON"
          items={kvPairs}
          json={railRaw}
          defaultOpen={false}
        />
      </aside>
    </section>
  )
}
