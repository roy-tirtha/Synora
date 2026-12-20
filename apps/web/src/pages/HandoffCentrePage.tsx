import { useEffect, useMemo, useState, type JSX } from 'react'
import type { HandoffActivity, UiSourceDetail } from '@synora/contracts'
import { ApiClientError, synoraApi } from '../api/client'
import { PlaybackBar, ProvenanceBadge, TechInspector, type TechKvItem } from '../components/Common'
import { SynoraIcon, type IconName } from '../components/Icons'
import { IsoNode, IsoWire, IsoZone, isoAnchors, type IsoTone } from '../components/IsoPrimitives'
import type { ProvenanceKey, SynoraStore } from '../state/useSynoraStore'

type HandoffSwitchId = 'live' | 'ref'

interface StageDefinition {
  id: 'capture' | 'store' | 'retrieve' | 'acknowledge' | 'complete'
  idx: number
  title: string
  icon: IconName
  subtitle: string
  desc: string
  apiHint: string
}

const STAGES: readonly StageDefinition[] = [
  {
    id: 'capture',
    idx: 0,
    title: '1. Capture',
    icon: 'codex',
    subtitle: 'Codex saves note',
    desc: 'Codex captures verified solution, failed approaches, and next steps in Geniffy source memory.',
    apiHint: 'MCP remember -> synora.handoff.v1',
  },
  {
    id: 'store',
    idx: 1,
    title: '2. Store',
    icon: 'sqlite',
    subtitle: 'SQLite pending',
    desc: 'Synora stores a durable pending handoff event locked to the intended recipient.',
    apiHint: 'POST /api/handoffs -> state: pending',
  },
  {
    id: 'retrieve',
    idx: 2,
    title: '3. Retrieve',
    icon: 'package',
    subtitle: 'SHA-256 checked',
    desc: 'Recipient retrieves the context package while Synora verifies the source digest matches the registered snapshot.',
    apiHint: 'POST /api/handoffs/{id}/retrieve',
  },
  {
    id: 'acknowledge',
    idx: 3,
    title: '4. Acknowledge',
    icon: 'opencode',
    subtitle: 'Agent receipt',
    desc: 'Recipient confirms receipt with a typed handoff receipt recorded in Geniffy.',
    apiHint: 'POST /api/handoffs/{id}/acknowledge',
  },
  {
    id: 'complete',
    idx: 4,
    title: '5. Complete',
    icon: 'check',
    subtitle: 'Terminal state',
    desc: 'Handoff closes cleanly with verified test results and full audit continuity.',
    apiHint: 'POST /api/handoffs/{id}/complete',
  },
]

const STAGE_COORDS = [
  { x: 20, y: 34, w: 164, h: 76 },
  { x: 214, y: 34, w: 164, h: 76 },
  { x: 408, y: 34, w: 164, h: 76 },
  { x: 602, y: 34, w: 164, h: 76 },
  { x: 796, y: 34, w: 164, h: 76 },
] as const

const FAIL_POS = { x: 484, y: 144, w: 202, h: 74 } as const

function stateToStepIndex(state: HandoffActivity['state']): { step: number; failed: boolean } {
  switch (state) {
    case 'pending':
      return { step: 1, failed: false }
    case 'retrieved':
      return { step: 2, failed: false }
    case 'acknowledged':
      return { step: 3, failed: false }
    case 'completed':
      return { step: 4, failed: false }
    case 'failed':
      return { step: 1, failed: true }
  }
}

interface SourceFetchState {
  status: 'idle' | 'loading' | 'loaded' | 'error'
  sourceId: string
  detail: UiSourceDetail | null
  errorCode: string | null
  errorMessage: string | null
}

interface ResolvedHandoffView {
  mode: HandoffSwitchId
  id: string
  shortId: string
  task: string
  from: string
  to: string
  model: string
  genuineState: HandoffActivity['state']
  genuineLabel: string
  provenance: ProvenanceKey
  sequence: number
  occurredAt: string
  receiptSourceId?: string | undefined
  digestSha256: string
  verifiedSolutions: string[]
  failedAttempts: string[]
  continuation: string[]
  activityJson: Record<string, unknown>
}

export function HandoffCentrePage({ store }: { store: SynoraStore }): JSX.Element {
  const [selectedId, setSelectedId] = useState<HandoffSwitchId>('live')
  const [simulateDelivery, setSimulateDelivery] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [activeStep, setActiveStep] = useState<number>(1)
  const [failedBranch, setFailedBranch] = useState(false)
  const [expandedPkg, setExpandedPkg] = useState({
    solutions: true,
    deadEnds: true,
    continuation: false,
  })
  const [refreshNonce, setRefreshNonce] = useState(0)

  const latestLiveEvent = useMemo(() => {
    if (store.activity.length === 0) return null
    return store.activity[store.activity.length - 1] ?? null
  }, [store.activity])

  const liveSourceId = latestLiveEvent?.sourceId ?? store.demoData.handoffs.live.handoffId
  const refSourceId = store.demoData.handoffs.reference.handoffId
  const inspectedSourceId = selectedId === 'live' ? liveSourceId : refSourceId

  const [sourceFetch, setSourceFetch] = useState<SourceFetchState>({
    status: 'loading',
    sourceId: inspectedSourceId,
    detail: null,
    errorCode: null,
    errorMessage: null,
  })

  useEffect(() => {
    if (store.statusLoading && refreshNonce === 0) return
    if (store.status?.provider.state === 'unconfigured' && refreshNonce === 0) {
      setSourceFetch({
        status: 'error',
        sourceId: inspectedSourceId,
        detail: null,
        errorCode: 'not-configured',
        errorMessage: 'Geniffy backend key not configured in server environment.',
      })
      return
    }
    const controller = new AbortController()
    setSourceFetch({
      status: 'loading',
      sourceId: inspectedSourceId,
      detail: null,
      errorCode: null,
      errorMessage: null,
    })

    synoraApi
      .fetchSource(inspectedSourceId, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return
        setSourceFetch({
          status: 'loaded',
          sourceId: inspectedSourceId,
          detail,
          errorCode: null,
          errorMessage: null,
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const code = error instanceof ApiClientError ? error.code : 'unavailable'
        const message =
          error instanceof Error ? error.message : 'Unable to fetch Geniffy source detail.'
        setSourceFetch({
          status: 'error',
          sourceId: inspectedSourceId,
          detail: null,
          errorCode: code,
          errorMessage: message,
        })
      })

    return () => controller.abort()
  }, [inspectedSourceId, refreshNonce, store.statusLoading, store.status?.provider.state])

  const item = useMemo<ResolvedHandoffView>(() => {
    const liveDemo = store.demoData.handoffs.live
    const refDemo = store.demoData.handoffs.reference
    const liveSource = sourceFetch.status === 'loaded' && sourceFetch.sourceId === inspectedSourceId
      ? sourceFetch.detail
      : null
    const parsedNote = liveSource?.parsedKind === 'handoff' ? liveSource.handoffNote : undefined

    if (selectedId === 'live') {
      const genuineState = latestLiveEvent?.state ?? liveDemo.state
      const handoffId = latestLiveEvent?.handoffId ?? liveDemo.handoffId
      const shortId = handoffId.length > 10 ? `${handoffId.slice(0, 8)}…` : handoffId
      const stateTitle = genuineState.charAt(0).toUpperCase() + genuineState.slice(1)
      const hasLiveData = Boolean(latestLiveEvent || liveSource)

      return {
        mode: 'live',
        id: handoffId,
        shortId,
        task: parsedNote?.task ?? latestLiveEvent?.task ?? liveDemo.task,
        from: parsedNote?.from ?? latestLiveEvent?.agent ?? liveDemo.from,
        to: parsedNote?.to ?? latestLiveEvent?.recipient ?? liveDemo.to,
        model: parsedNote?.model ?? latestLiveEvent?.model ?? liveDemo.model,
        genuineState,
        genuineLabel: `${stateTitle} (Genuine)`,
        provenance: hasLiveData ? 'liveVerified' : 'recordedGenuine',
        sequence: latestLiveEvent?.sequence ?? liveDemo.sequence,
        occurredAt: latestLiveEvent?.occurredAt ?? liveDemo.occurredAt,
        digestSha256: liveDemo.digestSha256,
        verifiedSolutions: parsedNote?.verifiedSolutions ?? liveDemo.verifiedSolutions,
        failedAttempts: parsedNote?.failedAttempts ?? liveDemo.failedAttempts,
        continuation: parsedNote?.continuation ?? liveDemo.continuation,
        activityJson: {
          sequence: latestLiveEvent?.sequence ?? liveDemo.sequence,
          handoffId,
          sourceId: latestLiveEvent?.sourceId ?? liveDemo.handoffId,
          state: genuineState,
          agent: parsedNote?.from ?? latestLiveEvent?.agent ?? liveDemo.from,
          recipient: parsedNote?.to ?? latestLiveEvent?.recipient ?? liveDemo.to,
          model: parsedNote?.model ?? latestLiveEvent?.model ?? liveDemo.model,
          task: parsedNote?.task ?? latestLiveEvent?.task ?? liveDemo.task,
          occurredAt: latestLiveEvent?.occurredAt ?? liveDemo.occurredAt,
          ...(liveSource
            ? {
                providerSource: {
                  id: liveSource.id,
                  status: liveSource.status,
                  parsedKind: liveSource.parsedKind,
                  requestId: liveSource.requestId ?? null,
                },
              }
            : {}),
        },
      }
    }

    return {
      mode: 'ref',
      id: refDemo.handoffId,
      shortId: refDemo.shortId,
      task: parsedNote?.task ?? refDemo.task,
      from: parsedNote?.from ?? refDemo.from,
      to: parsedNote?.to ?? refDemo.to,
      model: parsedNote?.model ?? refDemo.model,
      genuineState: 'completed',
      genuineLabel: 'Completed (Recorded)',
      provenance: 'recordedGenuine',
      sequence: refDemo.sequence,
      occurredAt: refDemo.occurredAt,
      receiptSourceId: refDemo.receiptSourceId,
      digestSha256: refDemo.digestSha256,
      verifiedSolutions: parsedNote?.verifiedSolutions ?? refDemo.verifiedSolutions,
      failedAttempts: parsedNote?.failedAttempts ?? refDemo.failedAttempts,
      continuation: parsedNote?.continuation ?? refDemo.continuation,
      activityJson: {
        handoffId: refDemo.handoffId,
        receiptSourceId: refDemo.receiptSourceId,
        state: 'completed',
        agent: parsedNote?.from ?? refDemo.from,
        recipient: parsedNote?.to ?? refDemo.to,
        model: parsedNote?.model ?? refDemo.model,
        task: parsedNote?.task ?? refDemo.task,
        commit: refDemo.commit,
        occurredAt: refDemo.occurredAt,
        ...(liveSource
          ? {
              providerSource: {
                id: liveSource.id,
                status: liveSource.status,
                parsedKind: liveSource.parsedKind,
                requestId: liveSource.requestId ?? null,
              },
            }
          : {}),
      },
    }
  }, [inspectedSourceId, latestLiveEvent, selectedId, sourceFetch, store.demoData.handoffs])

  const maxStepForMode = useMemo(() => {
    if (selectedId === 'ref') return 4
    if (simulateDelivery) return 4
    return stateToStepIndex(item.genuineState).step
  }, [item.genuineState, selectedId, simulateDelivery])

  useEffect(() => {
    if (!playing) return
    const delayMs = Math.round(1500 / speed)
    const timer = window.setInterval(() => {
      setActiveStep((prev) => {
        if (prev < maxStepForMode) {
          return prev + 1
        }
        setPlaying(false)
        return prev
      })
    }, delayMs)
    return () => window.clearInterval(timer)
  }, [maxStepForMode, playing, speed])

  const handleSwitch = (nextId: HandoffSwitchId) => {
    setPlaying(false)
    setSelectedId(nextId)
    if (nextId === 'ref') {
      setFailedBranch(false)
      setActiveStep(4)
      return
    }
    const mapped = stateToStepIndex(latestLiveEvent?.state ?? store.demoData.handoffs.live.state)
    setFailedBranch(mapped.failed)
    setActiveStep(mapped.step)
  }

  const handleToggleSimulate = () => {
    setPlaying(false)
    const nextSim = !simulateDelivery
    setSimulateDelivery(nextSim)
    setFailedBranch(false)
    const genuineMax = stateToStepIndex(item.genuineState).step
    if (!nextSim && activeStep > genuineMax) {
      setActiveStep(genuineMax)
    } else if (nextSim && activeStep < 2) {
      setActiveStep(2)
    }
  }

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (selectedId === 'live' && !simulateDelivery && item.genuineState === 'pending') {
      setSimulateDelivery(true)
    }
    setFailedBranch(false)
    const effectiveMax = selectedId === 'live' && item.genuineState === 'pending' ? 4 : maxStepForMode
    if (activeStep >= effectiveMax) {
      setActiveStep(0)
    }
    setPlaying(true)
  }

  const handleReplay = () => {
    if (selectedId === 'live' && !simulateDelivery && item.genuineState === 'pending') {
      setSimulateDelivery(true)
    }
    setFailedBranch(false)
    setActiveStep(0)
    setPlaying(true)
  }

  const handlePrev = () => {
    setPlaying(false)
    setFailedBranch(false)
    setActiveStep((prev) => Math.max(0, prev - 1))
  }

  const handleNext = () => {
    setPlaying(false)
    setFailedBranch(false)
    if (selectedId === 'live' && !simulateDelivery && activeStep >= 1) {
      setSimulateDelivery(true)
    }
    setActiveStep((prev) => Math.min(4, prev + 1))
  }

  const handleSelectStage = (idx: number) => {
    setPlaying(false)
    setFailedBranch(false)
    if (selectedId === 'live' && idx > 1 && !simulateDelivery) {
      setSimulateDelivery(true)
    }
    setActiveStep(idx)
  }

  const isLiveBlocked = item.mode === 'live' && !simulateDelivery && item.genuineState === 'pending'
  const stageMeta = failedBranch
    ? {
        title: 'Failed Branch (Any Non-Terminal State)',
        desc: 'If OpenCode or a downstream recipient encounters an unrecoverable error after Pending, Retrieved, or Acknowledged, it submits a typed failure receipt to close the handoff cleanly.',
        apiHint: 'POST /api/handoffs/{id}/fail',
      }
    : (STAGES[activeStep] ?? STAGES[1]!)

  const zoneLabel =
    item.mode === 'live'
      ? simulateDelivery
        ? 'SIMULATION PREVIEW · GENUINE HANDOFF REMAINS PENDING'
        : `LIVE HANDOFF LIFECYCLE · GENUINE ${item.genuineState.toUpperCase()} STATE`
      : 'RECORDED REFERENCE LIFECYCLE · COMPLETED'

  const inspectorItems: TechKvItem[] = [
    ['Stage Operation', stageMeta.apiHint],
    ['Source ID', item.id],
    [
      'Live Source Fetch',
      sourceFetch.status === 'loaded'
        ? `HTTP 200 · ${sourceFetch.detail?.status ?? 'learned'}${sourceFetch.detail?.requestId ? ` · req ${sourceFetch.detail.requestId}` : ''}`
        : sourceFetch.status === 'loading'
          ? 'Fetching /api/ui/sources/…'
          : `${sourceFetch.errorCode ?? 'unavailable'} (${sourceFetch.errorMessage ?? 'fallback record'})`,
    ],
    ['SHA-256 Digest', item.digestSha256],
    ['Storage Guard', 'UNIQUE(handoffId, state) · BEGIN IMMEDIATE · 409 conflict'],
  ]

  const sourceFetchTag =
    sourceFetch.status === 'loaded' ? (
      <span className="tag tag-teal">Source Fetched Live</span>
    ) : sourceFetch.status === 'loading' ? (
      <span className="tag tag-muted">Fetching Source…</span>
    ) : (
      <span className="tag tag-amber" title={sourceFetch.errorMessage ?? undefined}>
        Source Fallback ({sourceFetch.errorCode ?? 'offline'})
      </span>
    )

  return (
    <section className="page active p-handoffs" aria-label="Handoff Centre">
      <div className="card graph-surface" style={{ gap: 9, padding: '12px 14px' }}>
        <div className="p58-head-row">
          <div>
            <span className="eyebrow">Durable Cross-Agent Handoff Lifecycle</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
              <h2 className="h2">
                {item.task}{' '}
                <span className="mono" style={{ fontSize: 13, color: 'var(--muted)' }}>
                  ({item.shortId})
                </span>
              </h2>
              <span className={`tag ${item.mode === 'live' && item.genuineState === 'pending' ? 'tag-coral' : 'tag-teal'}`}>
                <span className={`dot ${item.mode === 'live' && item.genuineState === 'pending' ? 'dot-coral' : 'dot-teal'}`} />
                Genuine State: {item.genuineState.charAt(0).toUpperCase() + item.genuineState.slice(1)}
              </span>
              <ProvenanceBadge provenance={item.mode === 'live' && simulateDelivery ? 'simulatedDemo' : item.provenance} />
              {sourceFetchTag}
              {item.mode === 'live' && simulateDelivery ? (
                <span className="tag tag-amber">Simulation Preview Active · Genuine Status: Pending</span>
              ) : null}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="p58-seg" role="tablist" aria-label="Handoff record switcher">
              <button
                type="button"
                role="tab"
                aria-selected={selectedId === 'live'}
                className={`p58-seg-btn${selectedId === 'live' ? ' active-coral' : ''}`}
                onClick={() => handleSwitch('live')}
              >
                Live: {liveSourceId.slice(0, 8)}… ({latestLiveEvent?.state ?? 'Pending'})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedId === 'ref'}
                className={`p58-seg-btn${selectedId === 'ref' ? ' active-teal' : ''}`}
                onClick={() => handleSwitch('ref')}
              >
                Reference: 3ab43137… → ada015c6…
              </button>
            </div>

            {item.mode === 'live' ? (
              <button
                type="button"
                className="p58-toggle"
                aria-pressed={simulateDelivery}
                onClick={handleToggleSimulate}
              >
                <span className="p58-toggle-dot" />
                Simulate Delivery
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => {
                void store.refreshActivity()
                setRefreshNonce((n) => n + 1)
              }}
              title="Refresh /api/ui/activity and source detail"
            >
              <SynoraIcon name="replay" size={12} />
              Refresh
            </button>
          </div>
        </div>

        <div
          className={`iso-stage${playing ? '' : ' paused'}`}
          style={{ minHeight: 185, maxHeight: 230, cursor: 'default' }}
        >
          <svg className="iso-svg" viewBox="0 0 980 232" role="img" aria-label="2.5D Handoff Lifecycle Stage">
            <IsoZone
              x={8}
              y={8}
              w={964}
              h={218}
              label={zoneLabel}
              badge={item.genuineLabel}
              tone={item.mode === 'live' ? 'coral' : 'teal'}
            />

            {STAGE_COORDS.slice(0, 4).map((pos, idx) => {
              const nextPos = STAGE_COORDS[idx + 1]!
              const a1 = isoAnchors(pos.x, pos.y, pos.w, pos.h)
              const a2 = isoAnchors(nextPos.x, nextPos.y, nextPos.w, nextPos.h)
              const d = `M ${a1.right.x} ${a1.right.y} L ${a2.left.x} ${a2.left.y}`
              const reached = !failedBranch && activeStep > idx
              const isCurrentEdge = !failedBranch && activeStep === idx + 1
              let tone: IsoTone = 'muted'
              if (reached) {
                tone =
                  item.mode === 'live' && simulateDelivery && idx >= 1
                    ? 'amber'
                    : idx === 0
                      ? 'teal'
                      : 'coral'
              }
              return (
                <IsoWire
                  key={`hw-${idx}`}
                  id={`hw-${idx}`}
                  d={d}
                  tone={tone}
                  dashed={!reached}
                  animated={isCurrentEdge && (playing || simulateDelivery || item.mode === 'ref')}
                  dimmed={isLiveBlocked && idx >= 1}
                  speed={speed}
                />
              )
            })}

            {[1, 2, 3].map((srcIdx) => {
              const srcPos = STAGE_COORDS[srcIdx]!
              const sa = isoAnchors(srcPos.x, srcPos.y, srcPos.w, srcPos.h)
              const failAnch = isoAnchors(FAIL_POS.x, FAIL_POS.y, FAIL_POS.w, FAIL_POS.h)
              const tx = failAnch.left.x + (srcIdx === 1 ? 0 : srcIdx === 2 ? 70 : 180)
              const ty = srcIdx === 1 ? failAnch.left.y : failAnch.top.y
              const d =
                srcIdx === 1
                  ? `M ${sa.bottom.x} ${sa.bottom.y} C ${sa.bottom.x} 181, ${tx - 40} 181, ${tx} ${ty}`
                  : `M ${sa.bottom.x} ${sa.bottom.y} Q ${sa.bottom.x} ${ty - 14}, ${tx} ${ty}`
              return (
                <IsoWire
                  key={`hw-fail-${srcIdx}`}
                  id={`hw-fail-${srcIdx}`}
                  d={d}
                  tone={failedBranch ? 'amber' : 'muted'}
                  dashed
                  animated={failedBranch && srcIdx === 1}
                  dimmed={!failedBranch}
                  speed={speed}
                  label={srcIdx === 2 ? 'fail branch' : undefined}
                  labelX={srcIdx === 2 ? 520 : undefined}
                  labelY={srcIdx === 2 ? 128 : undefined}
                />
              )
            })}

            {STAGES.map((st, idx) => {
              const pos = STAGE_COORDS[idx]!
              const selected = !failedBranch && activeStep === idx
              const completed = !failedBranch && activeStep > idx
              const lockedFuture = isLiveBlocked && idx >= 2
              let tone: IsoTone = 'muted'
              let badge = 'Waiting'
              if (completed) {
                tone = item.mode === 'live' && simulateDelivery && idx >= 2 ? 'amber' : 'teal'
                badge = item.mode === 'live' && simulateDelivery && idx >= 2 ? 'Preview' : 'Done'
              } else if (selected) {
                tone =
                  item.mode === 'live' && idx === 1 && !simulateDelivery
                    ? 'coral'
                    : item.mode === 'live' && simulateDelivery && idx >= 2
                      ? 'amber'
                      : 'teal'
                badge =
                  item.mode === 'live' && idx === 1 && !simulateDelivery
                    ? 'Pending'
                    : item.mode === 'live' && simulateDelivery && idx >= 2
                      ? 'Simulated'
                      : 'Active'
              }
              if (lockedFuture) {
                badge = idx === 2 ? 'Awaiting Ack' : 'Locked'
              }

              return (
                <IsoNode
                  key={st.id}
                  id={`stage-${st.id}`}
                  x={pos.x}
                  y={pos.y}
                  w={pos.w}
                  h={pos.h}
                  title={st.title}
                  subtitle={st.subtitle}
                  badge={badge}
                  tone={tone}
                  icon={st.icon}
                  selected={selected}
                  dimmed={lockedFuture || (failedBranch && idx > 1)}
                  pulse={selected}
                  onClick={() => handleSelectStage(idx)}
                />
              )
            })}

            <IsoNode
              id="stage-failed"
              x={FAIL_POS.x}
              y={FAIL_POS.y}
              w={FAIL_POS.w}
              h={FAIL_POS.h}
              title="Failed Branch"
              subtitle="Non-terminal -> fail"
              badge={failedBranch ? 'Previewing' : 'Optional'}
              tone={failedBranch ? 'amber' : 'muted'}
              icon="alert"
              selected={failedBranch}
              dimmed={!failedBranch && isLiveBlocked}
              pulse={failedBranch}
              onClick={() => {
                setPlaying(false)
                setFailedBranch(true)
              }}
            />
          </svg>
        </div>

        <PlaybackBar
          playing={playing}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onPrev={handlePrev}
          onNext={handleNext}
          currentStep={failedBranch ? -1 : activeStep}
          totalSteps={STAGES.length}
          stepTitles={STAGES.map((s) => s.title)}
          onSelectStep={handleSelectStage}
          speed={speed}
          onChangeSpeed={setSpeed}
          statusText={`${item.from} → ${item.to} · ${item.model}`}
          extraDots={
            <button
              type="button"
              className={`btn btn-sm ${failedBranch ? 'btn-primary' : 'btn-subtle'}`}
              onClick={() => {
                setPlaying(false)
                setFailedBranch((prev) => !prev)
              }}
              style={{ marginLeft: 6, height: 22, fontSize: 10.5 }}
            >
              <SynoraIcon name="alert" size={12} />
              Failed Branch
            </button>
          }
        />
      </div>

      <div className="handoff-split">
        <div className="card" style={{ gap: 9 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Context Package Contents</span>
              <h3 className="h3">Expandable Handoff Guardrails ({item.shortId})</h3>
            </div>
            <span className="tag tag-ink">
              {item.from} → {item.to}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto', minHeight: 0 }}>
            <div className="p58-pkg-item">
              <button
                type="button"
                className="p58-pkg-trigger"
                aria-expanded={expandedPkg.solutions}
                onClick={() => setExpandedPkg((p) => ({ ...p, solutions: !p.solutions }))}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <SynoraIcon name="check" size={14} />
                  Verified Solutions ({item.verifiedSolutions.length})
                </span>
                <span className="tag tag-teal">5/5 Pass</span>
              </button>
              {expandedPkg.solutions ? (
                <div className="p58-pkg-body">
                  {item.verifiedSolutions.map((solution, idx) => (
                    <div className="mini-row hl" key={idx}>
                      <span>{solution}</span>
                      <span>Verified</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="p58-pkg-item">
              <button
                type="button"
                className="p58-pkg-trigger"
                aria-expanded={expandedPkg.deadEnds}
                onClick={() => setExpandedPkg((p) => ({ ...p, deadEnds: !p.deadEnds }))}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <SynoraIcon name="alert" size={14} />
                  Skipped Dead Ends ({item.failedAttempts.length})
                </span>
                <span className="tag tag-amber">Avoid</span>
              </button>
              {expandedPkg.deadEnds ? (
                <div className="p58-pkg-body">
                  {item.failedAttempts.map((attempt, idx) => (
                    <div className="mini-row" key={idx}>
                      <span>{attempt}</span>
                      <span className="tag tag-amber">Skip</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="p58-pkg-item">
              <button
                type="button"
                className="p58-pkg-trigger"
                aria-expanded={expandedPkg.continuation}
                onClick={() => setExpandedPkg((p) => ({ ...p, continuation: !p.continuation }))}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <SynoraIcon name="package" size={14} />
                  Continuation &amp; Integrity Guards
                </span>
                <span className="tag tag-coral">{item.genuineLabel}</span>
              </button>
              {expandedPkg.continuation ? (
                <div className="p58-pkg-body">
                  {item.continuation.map((line, idx) => (
                    <div className="mini-row" key={idx}>
                      <span>{line}</span>
                      <span>{item.to}</span>
                    </div>
                  ))}
                  <div className="p58-kv">
                    <span className="p58-kv-k">Source Immutability</span>
                    <span className="p58-kv-v">SHA-256 verified on retrieval</span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="card" style={{ gap: 9 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Selected Lifecycle Stage</span>
              <h3 className="h3">{stageMeta.title}</h3>
            </div>
            <span className={`tag ${item.mode === 'live' && item.genuineState === 'pending' ? 'tag-coral' : 'tag-teal'}`}>
              <span className={`dot ${item.mode === 'live' && item.genuineState === 'pending' ? 'dot-coral' : 'dot-teal'}`} />
              Genuine State: {item.genuineState.charAt(0).toUpperCase() + item.genuineState.slice(1)}
            </span>
          </div>

          <p className="p-sm">{stageMeta.desc}</p>

          {item.mode === 'live' ? (
            <div className="callout callout-amber">
              <strong>Why Live Delivery Is Still Pending</strong>
              OpenCode free-tier models hit provider limits (<code>no-route</code> and{' '}
              <code>HTTP 429</code>) before invoking MCP tools. Simulate Delivery previews
              downstream steps without altering the genuine <code>{item.genuineState}</code> status or
              impersonating OpenCode.
            </div>
          ) : (
            <div className="callout callout-teal">
              <strong>Completed Reference Verified</strong>
              OpenCode retrieved <code>3ab43137…</code>, skipped both 3/5 dead ends, applied the
              safe-int guard (5/5), and stored receipt <code>ada015c6…</code>.
            </div>
          )}

          <TechInspector
            summary="Technical Inspector · HandoffActivity JSON & SHA-256 Digest"
            items={inspectorItems}
            json={item.activityJson}
            style={{ marginTop: 'auto' }}
          />
        </div>
      </div>
    </section>
  )
}
