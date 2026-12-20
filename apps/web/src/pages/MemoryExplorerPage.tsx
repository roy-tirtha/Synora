import { useCallback, useEffect, useMemo, useState, type JSX } from 'react'
import type { UiBriefingResponse, UiMemoryDetail, UiMemoryItem } from '@synora/contracts'
import { ApiClientError, synoraApi } from '../api/client'
import {
  ConfirmMutationModal,
  ProvenanceBadge,
  TechInspector,
} from '../components/Common'
import { SynoraIcon } from '../components/Icons'
import {
  IsoNode,
  IsoPackage,
  IsoVault,
  IsoWire,
  IsoZone,
} from '../components/IsoPrimitives'
import type { DemoMemory, ProvenanceKey, SynoraStore } from '../state/useSynoraStore'

type MemoryFilter = 'all' | 'solutions' | 'failed' | 'rules' | 'corrected'

interface NormalizedMemory {
  id: number
  category: DemoMemory['category']
  status: string
  title: string
  text: string
  sourceId: string
  sourceTitle: string
  replaces?: number | undefined
  replacedBy?: number[] | undefined
  learnedAt: string
  isLive: boolean
}

const RETRIEVAL_STEPS = [
  { id: 1, label: 'Parse Task Cue', badge: 'Cue Parsed', active: ['cue'], wires: [] as string[] },
  { id: 2, label: 'Query Geniffy Vault', badge: 'Vault Hit', active: ['cue', 'vault'], wires: ['w-cue-vault'] },
  {
    id: 3,
    label: 'Retrieve Solution + 2 Dead Ends',
    badge: '5/5 + 2 Skips',
    active: ['vault', 'sol', 'dead'],
    wires: ['w-vault-sol', 'w-vault-dead'],
  },
  {
    id: 4,
    label: 'Assemble Context Package',
    badge: 'Package Ready',
    active: ['sol', 'dead', 'pkg'],
    wires: ['w-sol-pkg', 'w-dead-pkg'],
  },
]

function normalizeCategory(kind: string, status: string): DemoMemory['category'] {
  const k = kind.toLowerCase()
  const s = status.toLowerCase()
  if (s === 'struck' || s === 'retired' || s === 'corrected' || k === 'corrected') return 'corrected'
  if (k.includes('solution')) return 'solution'
  if (k.includes('fail') || k.includes('dead')) return 'failed'
  if (k.includes('skill')) return 'skill'
  if (k.includes('progress') || k.includes('handoff')) return 'progress'
  return 'rule'
}

function summarizeText(text: string): string {
  const trimmed = text.trim()
  if (trimmed.length <= 68) return trimmed
  const firstBreak = trimmed.search(/[.\n]/)
  if (firstBreak > 12 && firstBreak <= 68) return trimmed.slice(0, firstBreak)
  return `${trimmed.slice(0, 65)}…`
}

function mapLiveMemory(item: UiMemoryItem): NormalizedMemory {
  return {
    id: item.id,
    category: normalizeCategory(item.kind, item.status),
    status: item.status,
    title: summarizeText(item.text),
    text: item.text,
    sourceId: item.source?.id ?? 'geniffy',
    sourceTitle: item.source?.title ?? item.kind,
    learnedAt: item.learnedAt ?? item.saidAt ?? '2026-12-20T00:00:00Z',
    isLive: true,
  }
}

function mapDemoMemory(item: DemoMemory): NormalizedMemory {
  return {
    id: item.id,
    category: item.category,
    status: item.status,
    title: item.title,
    text: item.text,
    sourceId: item.source,
    sourceTitle: item.category,
    replaces: item.replaces,
    replacedBy: item.replacedBy,
    learnedAt: item.learnedAt,
    isLive: false,
  }
}

function categoryTag(cat: DemoMemory['category']): JSX.Element {
  if (cat === 'rule') return <span className="tag tag-teal">Rule</span>
  if (cat === 'solution') return <span className="tag tag-sage">Solution</span>
  if (cat === 'failed') return <span className="tag tag-amber">Dead End</span>
  if (cat === 'skill') return <span className="tag tag-ink">Skill</span>
  if (cat === 'progress') return <span className="tag tag-coral">Progress</span>
  return <span className="tag tag-muted">Struck</span>
}

function formatError(err: unknown): string {
  if (err instanceof ApiClientError) {
    return err.requestId ? `${err.message} (${err.code} · ${err.requestId})` : `${err.message} (${err.code})`
  }
  if (err instanceof Error) return err.message
  return 'Unexpected error communicating with Geniffy.'
}

type PendingMutation =
  | { kind: 'capture'; title: string; text: string }
  | { kind: 'correct'; memoryId: number; text: string }

export function MemoryExplorerPage({ store }: { store: SynoraStore }): JSX.Element {
  const { demoData, reducedMotion, status } = store
  const correction = demoData.correction

  const [query, setQuery] = useState<string>('retry delay zero safe integer guard')
  const [filter, setFilter] = useState<MemoryFilter>('all')
  const [selectedId, setSelectedId] = useState<number>(42760)
  const [lineageView, setLineageView] = useState<'before' | 'after'>('after')
  const [stepIdx, setStepIdx] = useState<number>(3)
  const [playing, setPlaying] = useState<boolean>(false)

  // Live API states
  const [liveMemories, setLiveMemories] = useState<NormalizedMemory[] | null>(null)
  const [liveTotal, setLiveTotal] = useState<number | null>(null)
  const [liveRequestId, setLiveRequestId] = useState<string | undefined>(undefined)
  const [memLoading, setMemLoading] = useState<boolean>(false)
  const [memError, setMemError] = useState<string | null>(null)

  const [detail, setDetail] = useState<UiMemoryDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState<boolean>(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [briefing, setBriefing] = useState<UiBriefingResponse | null>(null)
  const [briefingLoading, setBriefingLoading] = useState<boolean>(false)
  const [briefingError, setBriefingError] = useState<string | null>(null)

  // Human-confirmed mutation forms & modal
  const [showCaptureForm, setShowCaptureForm] = useState<boolean>(false)
  const [captureTitle, setCaptureTitle] = useState<string>('')
  const [captureText, setCaptureText] = useState<string>('')

  const [showCorrectForm, setShowCorrectForm] = useState<boolean>(false)
  const [correctText, setCorrectText] = useState<string>('')

  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null)
  const [mutationBusy, setMutationBusy] = useState<boolean>(false)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [mutationNotice, setMutationNotice] = useState<string | null>(null)

  const loadMemories = useCallback(async (searchCue?: string) => {
    setMemLoading(true)
    setMemError(null)
    try {
      const page = await synoraApi.fetchMemories(searchCue, 25, 0)
      const mapped = page.memories.map(mapLiveMemory)
      setLiveMemories(mapped)
      setLiveTotal(page.total)
      setLiveRequestId(page.requestId)
      if (mapped.length > 0 && !mapped.some((m) => m.id === selectedId)) {
        const first = mapped[0]
        if (first) setSelectedId(first.id)
      }
    } catch (err) {
      setMemError(formatError(err))
      setLiveMemories(null)
      setLiveTotal(null)
    } finally {
      setMemLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    if (store.statusLoading) return
    if (status?.provider.state === 'unconfigured') {
      setMemError('Geniffy backend credentials are not configured in the server environment (not-configured).')
      setLiveMemories(null)
      setLiveTotal(null)
      return
    }
    void loadMemories()
    // Initial fetch once status resolves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.statusLoading, status?.provider.state])

  const loadDetail = useCallback(async (id: number) => {
    if (!liveMemories) {
      setDetail(null)
      setDetailError(null)
      return
    }
    setDetailLoading(true)
    setDetailError(null)
    try {
      const res = await synoraApi.fetchMemoryDetail(id)
      setDetail(res)
    } catch (err) {
      setDetail(null)
      setDetailError(formatError(err))
    } finally {
      setDetailLoading(false)
    }
  }, [liveMemories])

  useEffect(() => {
    if (liveMemories) {
      void loadDetail(selectedId)
    }
  }, [selectedId, liveMemories, loadDetail])

  // Retrieval animation timer
  useEffect(() => {
    if (reducedMotion && playing) {
      setPlaying(false)
      setStepIdx(RETRIEVAL_STEPS.length - 1)
    }
  }, [reducedMotion, playing])

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && playing) setPlaying(false)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [playing])

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    const timer = window.setInterval(() => {
      if (document.hidden) return
      setStepIdx((prev) => {
        if (prev < RETRIEVAL_STEPS.length - 1) return prev + 1
        setPlaying(false)
        return prev
      })
    }, 1150)
    return () => window.clearInterval(timer)
  }, [playing, reducedMotion])

  const startCueAnimation = useCallback(() => {
    if (reducedMotion) {
      setPlaying(false)
      setStepIdx(RETRIEVAL_STEPS.length - 1)
      return
    }
    setStepIdx(0)
    setPlaying(true)
  }, [reducedMotion])

  const handleRunBriefing = async () => {
    startCueAnimation()
    const cue = query.trim() || 'retry delay zero safe integer guard'
    setBriefingLoading(true)
    setBriefingError(null)
    try {
      const res = await synoraApi.runBriefing(cue)
      setBriefing(res)
      if (res.memories.length > 0) {
        setLiveMemories(res.memories.map(mapLiveMemory))
        setLiveTotal(res.memories.length)
        setLiveRequestId(res.requestId)
      }
    } catch (err) {
      setBriefingError(formatError(err))
    } finally {
      setBriefingLoading(false)
    }
  }

  const handleConfirmMutation = async () => {
    if (!pendingMutation) return
    setMutationBusy(true)
    setMutationError(null)
    try {
      if (pendingMutation.kind === 'capture') {
        const res = await synoraApi.captureMemory({
          title: pendingMutation.title,
          text: pendingMutation.text,
          confirmed: true,
        })
        setMutationNotice(
          `Captured source ${res.source.id} (${res.source.status})${res.requestId ? ` · req ${res.requestId}` : ''}`,
        )
        setShowCaptureForm(false)
        setCaptureTitle('')
        setCaptureText('')
        setPendingMutation(null)
        await loadMemories()
      } else {
        const res = await synoraApi.correctMemory(pendingMutation.memoryId, {
          text: pendingMutation.text,
          confirmed: true,
        })
        setMutationNotice(
          `Corrected memory #${pendingMutation.memoryId}${res.requestId ? ` · req ${res.requestId}` : ''}`,
        )
        setShowCorrectForm(false)
        setCorrectText('')
        setPendingMutation(null)
        await loadMemories()
        await loadDetail(pendingMutation.memoryId)
      }
    } catch (err) {
      setMutationError(formatError(err))
    } finally {
      setMutationBusy(false)
    }
  }

  const demoList = useMemo(() => demoData.memories.map(mapDemoMemory), [demoData.memories])
  const baseList = liveMemories ?? demoList
  const usingLive = liveMemories !== null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const tokens = q.split(/\s+/).filter(Boolean)
    return baseList.filter((m) => {
      if (filter === 'solutions' && m.category !== 'solution') return false
      if (filter === 'failed' && m.category !== 'failed') return false
      if (filter === 'rules' && m.category !== 'rule' && m.category !== 'skill') return false
      if (filter === 'corrected' && m.category !== 'corrected' && m.replaces !== correction.oldId && m.id !== correction.oldId) {
        return false
      }
      if (tokens.length === 0) return true
      const hay = `${m.id} ${m.category} ${m.title} ${m.text} ${m.sourceId}`.toLowerCase()
      return tokens.some((t) => hay.includes(t))
    })
  }, [baseList, filter, query, correction.oldId])

  const selected = useMemo(
    () => baseList.find((m) => m.id === selectedId) ?? filtered[0] ?? baseList[0],
    [baseList, filtered, selectedId],
  )

  const currentStep = RETRIEVAL_STEPS[stepIdx] ?? RETRIEVAL_STEPS[3]
  const activeSet = useMemo(() => new Set(currentStep?.active ?? []), [currentStep])
  const activeWires = useMemo(() => new Set(currentStep?.wires ?? []), [currentStep])
  const anim = !reducedMotion

  const totalBadgeCount = liveTotal ?? demoData.memoryStats.total
  const selProvenance: ProvenanceKey = selected?.status === 'struck' ? 'recordedGenuine' : 'liveVerified'
  const providerState = status?.provider.state

  return (
    <section className="page p-memory active" aria-label="Memory Explorer">
      <div className="mem-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 220 }}>
          <span className="eyebrow">Cue</span>
          <input
            id="memQueryInput"
            className="input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void loadMemories(query)
              }
            }}
            placeholder="Search memories, dead ends, rules..."
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={() => void loadMemories(query)}
            disabled={memLoading}
            title="Search live Geniffy vault"
          >
            <SynoraIcon name="search" size={13} /> {memLoading ? 'Searching…' : 'Search Live'}
          </button>
        </div>

        <div className="filter-pills">
          {([
            ['all', `All (${totalBadgeCount})`],
            ['solutions', 'Solutions'],
            ['failed', 'Failed Attempts'],
            ['rules', 'Rules & Skills'],
            ['corrected', 'Corrected'],
          ] as Array<[MemoryFilter, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`f-pill${filter === key ? ' active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm btn-teal"
            onClick={() => void handleRunBriefing()}
            disabled={briefingLoading}
          >
            <SynoraIcon name="brain" size={13} /> {briefingLoading ? 'Briefing…' : 'Run Live Briefing'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={startCueAnimation}>
            <SynoraIcon name="play" size={13} /> Play Cue Retrieval
          </button>
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={() => {
              setShowCaptureForm((prev) => !prev)
              setMutationError(null)
            }}
          >
            + Capture Memory
          </button>
        </div>
      </div>

      <div className="mem-split">
        <div className="card graph-surface" style={{ gap: 9, minHeight: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <span className="eyebrow">Shared Memory Retrieval</span>
              <h2 className="h2">Cue-to-Package Pipeline &amp; Memory Collection</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className={`tag ${usingLive ? 'tag-teal' : 'tag-amber'}`}>
                {usingLive ? 'Live Vault' : 'Snapshot Fallback'}
              </span>
              <div className="playback-controls">
                <button
                  type="button"
                  className="btn btn-sm btn-subtle"
                  onClick={() => {
                    setPlaying(false)
                    setStepIdx((prev) => Math.max(0, prev - 1))
                  }}
                  aria-label="Previous retrieval step"
                >
                  <SynoraIcon name="prev" size={12} />
                </button>
                <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, padding: '0 4px' }}>
                  {stepIdx + 1}/4 · {currentStep?.label}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-subtle"
                  onClick={() => {
                    setPlaying(false)
                    setStepIdx((prev) => Math.min(RETRIEVAL_STEPS.length - 1, prev + 1))
                  }}
                  aria-label="Next retrieval step"
                >
                  <SynoraIcon name="next" size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-subtle"
                  onClick={startCueAnimation}
                  aria-label="Replay retrieval"
                >
                  <SynoraIcon name="replay" size={12} />
                </button>
              </div>
            </div>
          </div>

          {memError ? (
            <div className="callout callout-amber">
              <strong>Live Memory Query {providerState === 'unconfigured' ? 'Unconfigured' : 'Unavailable'}</strong>
              {memError} — Showing curated Synora snapshot records below.
            </div>
          ) : null}

          {mutationNotice ? (
            <div className="callout callout-teal">
              <strong>Human-Confirmed Mutation Recorded</strong>
              {mutationNotice}
            </div>
          ) : null}

          {showCaptureForm ? (
            <div className="card" style={{ gap: 8, background: 'var(--surface-2)', borderStyle: 'dashed' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Capture New Memory Note (Human Confirmation Gate)</span>
                <button type="button" className="btn btn-sm btn-subtle" onClick={() => setShowCaptureForm(false)}>
                  Close
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
                <input
                  className="input"
                  type="text"
                  value={captureTitle}
                  onChange={(e) => setCaptureTitle(e.target.value)}
                  placeholder="Note title (e.g., Synthetic retry delay guard note)"
                />
                <textarea
                  className="input"
                  rows={2}
                  value={captureText}
                  onChange={(e) => setCaptureText(e.target.value)}
                  placeholder="Synthetic or consented factual memory text to record..."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={!captureTitle.trim() || !captureText.trim()}
                  onClick={() => {
                    setMutationError(null)
                    setPendingMutation({
                      kind: 'capture',
                      title: captureTitle.trim(),
                      text: captureText.trim(),
                    })
                  }}
                >
                  Review &amp; Confirm Capture
                </button>
              </div>
            </div>
          ) : null}

          <div
            style={{
              height: 'clamp(168px, 26vh, 212px)',
              border: '1px solid var(--line)',
              borderRadius: 10,
              background: 'var(--surface)',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            <svg
              className="iso-svg"
              viewBox="0 0 936 212"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="2.5D Memory Retrieval Pipeline"
            >
              <IsoZone
                x={10}
                y={8}
                w={916}
                h={196}
                label="Shared Memory Retrieval & Assembly"
                badge={currentStep?.badge}
                tone="teal"
              />
              {[
                { id: 'w-cue-vault', d: 'M 206 108 L 254 108', tone: 'teal' as const },
                { id: 'w-vault-sol', d: 'M 412 90 C 436 90, 444 64, 472 64', tone: 'teal' as const },
                { id: 'w-vault-dead', d: 'M 412 124 C 436 124, 444 150, 472 150', tone: 'amber' as const },
                { id: 'w-sol-pkg', d: 'M 672 64 C 700 64, 706 94, 732 94', tone: 'teal' as const },
                { id: 'w-dead-pkg', d: 'M 672 150 C 700 150, 706 118, 732 118', tone: 'coral' as const },
              ].map((w) => {
                const hit = activeWires.has(w.id)
                return (
                  <IsoWire
                    key={w.id}
                    id={w.id}
                    d={w.d}
                    tone={w.tone}
                    dimmed={!hit}
                    highlighted={hit}
                    animated={hit && anim}
                  />
                )
              })}

              <IsoNode
                id="cue"
                x={24}
                y={70}
                w={182}
                h={74}
                title="Task Cue"
                subtitle={query.slice(0, 22) || 'retry delay'}
                badge="Query"
                icon="search"
                tone="ink"
                dimmed={!activeSet.has('cue')}
                pulse={activeSet.has('cue') && stepIdx === 0 && anim}
                onClick={() => setSelectedId(42760)}
              />
              <IsoVault
                id="vault"
                x={254}
                y={58}
                w={158}
                h={98}
                title="Geniffy Vault"
                count={`${totalBadgeCount} MEM`}
                status={status?.provider.space ?? 'synora'}
                tone="teal"
                dimmed={!activeSet.has('vault')}
                pulse={activeSet.has('vault') && stepIdx === 1 && anim}
                onClick={() => setSelectedId(42760)}
              />
              <IsoNode
                id="sol"
                x={472}
                y={28}
                w={200}
                h={70}
                title="Verified Solution"
                subtitle="Safe-int guard (5/5)"
                badge="Keep"
                icon="check"
                tone="teal"
                dimmed={!activeSet.has('sol')}
                pulse={activeSet.has('sol') && stepIdx === 2 && anim}
                onClick={() => setSelectedId(44368)}
              />
              <IsoNode
                id="dead"
                x={472}
                y={114}
                w={200}
                h={70}
                title="2 Flagged Dead Ends"
                subtitle="?? & Math.max (3/5)"
                badge="Skip"
                icon="alert"
                tone="amber"
                dimmed={!activeSet.has('dead')}
                pulse={activeSet.has('dead') && stepIdx === 2 && anim}
                onClick={() => setSelectedId(44369)}
              />
              <IsoPackage
                id="pkg"
                x={732}
                y={64}
                w={182}
                h={84}
                title="Context Package"
                subtitle="f91d6c86 · ready"
                badge="Assembled"
                tone="coral"
                dimmed={!activeSet.has('pkg')}
                pulse={activeSet.has('pkg') && stepIdx === 3 && anim}
                onClick={() => setSelectedId(44384)}
              />
            </svg>
          </div>

          <div className="tbl tbl-scroll" style={{ flex: 1, minHeight: 110 }}>
            <div className="tbl-row head" style={{ gridTemplateColumns: '64px 82px minmax(0,1fr) 74px 96px' }}>
              <span>ID</span>
              <span>Kind</span>
              <span>Summary</span>
              <span>Status</span>
              <span>UTC</span>
            </div>
            {filtered.length > 0 ? (
              filtered.map((m) => {
                const isSel = selected?.id === m.id
                const isStruck = m.status === 'struck'
                const cls = `tbl-row interactive${isSel ? ' sel' : ''}${isStruck ? ' struck' : ''}`
                return (
                  <div
                    key={m.id}
                    className={cls}
                    role="button"
                    tabIndex={0}
                    style={{ gridTemplateColumns: '64px 82px minmax(0,1fr) 74px 96px' }}
                    onClick={() => setSelectedId(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(m.id)
                      }
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 700 }}>#{m.id}</span>
                    <span>{categoryTag(m.category)}</span>
                    <span
                      style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      title={m.text}
                    >
                      {m.title}
                    </span>
                    <span>
                      <span
                        className={`tag ${isStruck ? 'tag-muted' : m.status === 'learned' ? 'tag-sage' : 'tag-teal'}`}
                      >
                        {m.status}
                      </span>
                    </span>
                    <span className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                      {m.learnedAt.slice(5, 16).replace('T', ' ')}Z
                    </span>
                  </div>
                )
              })
            ) : (
              <div style={{ padding: 18, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                No records match that search cue. Clear the search box or click Search Live to query Geniffy.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--muted)' }}>
            <span>
              Showing {filtered.length} records of {totalBadgeCount} space memories ({demoData.memoryStats.learnedSources} sources)
            </span>
            <span className="mono">Click any row to inspect{usingLive ? ' (live detail)' : ''}</span>
          </div>
        </div>

        <aside className="right-rail">
          {selected ? (
            <div className="card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Selected Memory · #{selected.id}</span>
                <ProvenanceBadge provenance={selProvenance} />
              </div>
              <h2 className="h2">{selected.title}</h2>
              <p className="p-sm">{detail?.memory.text ?? selected.text}</p>
              {detailLoading ? (
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                  Loading live detail…
                </span>
              ) : null}
              {detailError ? (
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--amber-ink)' }}>
                  Detail unavailable: {detailError}
                </span>
              ) : null}
              {detail?.quote ? (
                <div className="callout callout-sage">
                  <strong>Quoted Source Excerpt</strong>
                  {detail.quote}
                </div>
              ) : null}
              <div className="mini-row">
                <span>Learned UTC</span>
                <span>{detail?.memory.learnedAt ?? selected.learnedAt}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-subtle"
                  onClick={() => {
                    setShowCorrectForm((prev) => !prev)
                    setCorrectText(detail?.memory.text ?? selected.text)
                    setMutationError(null)
                  }}
                >
                  Correct Memory #{selected.id}
                </button>
              </div>
              {showCorrectForm ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                  <textarea
                    className="input"
                    rows={3}
                    value={correctText}
                    onChange={(e) => setCorrectText(e.target.value)}
                    placeholder="Enter replacement factual memory text..."
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-subtle"
                      onClick={() => setShowCorrectForm(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={!correctText.trim()}
                      onClick={() => {
                        setMutationError(null)
                        setPendingMutation({
                          kind: 'correct',
                          memoryId: selected.id,
                          text: correctText.trim(),
                        })
                      }}
                    >
                      Review Correction
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {briefing || briefingError ? (
            <div className="card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Live Briefing Response</span>
                <ProvenanceBadge provenance={briefing ? 'liveVerified' : 'unavailablePlanned'} />
              </div>
              {briefingError ? (
                <div className="callout callout-amber">
                  <strong>Briefing Failed</strong>
                  {briefingError}
                </div>
              ) : briefing ? (
                <>
                  <p className="p-sm">{briefing.briefing || 'Briefing returned no narrative summary.'}</p>
                  <div className="mini-row">
                    <span>Memories / Lessons / Attempts</span>
                    <span>
                      {briefing.memories.length} / {briefing.lessons.length} / {briefing.attempts.length}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="card" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="eyebrow">Correction Lineage</span>
              <div className="p14-seg">
                <button
                  type="button"
                  className={`p14-seg-btn${lineageView === 'before' ? ' active' : ''}`}
                  onClick={() => {
                    setLineageView('before')
                    setSelectedId(41895)
                  }}
                >
                  41895 Struck
                </button>
                <button
                  type="button"
                  className={`p14-seg-btn coral${lineageView === 'after' ? ' active' : ''}`}
                  onClick={() => {
                    setLineageView('after')
                    setSelectedId(42760)
                  }}
                >
                  42760 &amp; 42761 Current
                </button>
              </div>
            </div>

            <div className={`slab ${lineageView === 'before' ? 'amber' : 'muted'}`} style={{ padding: '8px 10px' }}>
              <div className="slab-head">
                <span className="slab-title" style={{ textDecoration: 'line-through' }}>
                  #41895 · Old 1000 ms assertion
                </span>
                <span className="tag tag-muted">Struck</span>
              </div>
              <div className="slab-meta">{correction.oldText}</div>
            </div>

            <div style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 10.5, color: 'var(--teal-ink)', fontWeight: 700 }}>
              ↓ Scoped human correction ({correction.correctedAt})
            </div>

            <div className={`slab ${lineageView === 'after' ? 'teal' : 'muted'}`} style={{ padding: '8px 10px' }}>
              <div className="slab-head">
                <span className="slab-title">#42760 &amp; #42761 · Guarded 0 ms</span>
                <span className="tag tag-teal">Current</span>
              </div>
              <div className="slab-meta">
                Explicit 0 ms preserved; 1000 ms fallback applies only to invalid or absent input. Active across all clients.
              </div>
            </div>
          </div>

          <TechInspector
            summary="Source Metadata & Raw JSON"
            items={[
              ['Memory ID', selected?.id],
              ['Source ID', detail?.memory.source?.id ?? selected?.sourceId],
              ['Search Req ID', liveRequestId ?? demoData.memoryStats.searchRequestId],
              ['Correction Req', correction.requestId],
            ]}
            json={{ memory: detail ?? selected, briefing: briefing ?? undefined, correction }}
            defaultOpen={false}
          />
        </aside>
      </div>

      <ConfirmMutationModal
        open={pendingMutation !== null}
        title={
          pendingMutation?.kind === 'capture'
            ? 'Confirm Memory Note Capture'
            : `Confirm Correction to Memory #${pendingMutation?.memoryId ?? ''}`
        }
        description={
          pendingMutation?.kind === 'capture'
            ? 'This writes a synthetic or developer-consented note to the configured Geniffy project space.'
            : 'This submits a human-authorized correction to Geniffy, preserving an auditable lineage.'
        }
        endpointLabel={
          pendingMutation?.kind === 'capture'
            ? 'POST /api/ui/memories'
            : `POST /api/ui/memories/${pendingMutation?.memoryId ?? ''}/correct`
        }
        targetId={pendingMutation?.kind === 'correct' ? pendingMutation.memoryId : undefined}
        payload={
          pendingMutation?.kind === 'capture'
            ? { title: pendingMutation.title, text: pendingMutation.text, confirmed: true }
            : pendingMutation?.kind === 'correct'
              ? { text: pendingMutation.text, confirmed: true }
              : {}
        }
        busy={mutationBusy}
        error={mutationError}
        onConfirm={handleConfirmMutation}
        onCancel={() => {
          if (!mutationBusy) {
            setPendingMutation(null)
            setMutationError(null)
          }
        }}
      />
    </section>
  )
}
