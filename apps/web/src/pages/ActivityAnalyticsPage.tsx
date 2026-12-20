import { useEffect, useMemo, useState, type JSX } from 'react'
import { PlaybackBar, ProvenanceBadge, TechInspector, type TechKvItem } from '../components/Common'
import { SynoraIcon, type IconName } from '../components/Icons'
import type { DemoTimelineEvent, SynoraStore } from '../state/useSynoraStore'

type LaneId = DemoTimelineEvent['lane']
type LaneFilter = 'All' | LaneId

const LANES: ReadonlyArray<{ id: LaneId; icon: IconName; label: string }> = [
  { id: 'Codex', icon: 'codex', label: 'Codex' },
  { id: 'OpenCode', icon: 'opencode', label: 'OpenCode' },
  { id: 'Geniffy', icon: 'geniffy', label: 'Geniffy' },
  { id: 'Local Store', icon: 'sqlite', label: 'Local Store' },
]

const TIME_COLS: ReadonlyArray<{ id: DemoTimelineEvent['col']; label: string }> = [
  { id: 't0', label: 'Dec 19 · 16:38Z' },
  { id: 't1', label: 'Dec 19 · 16:42Z' },
  { id: 't2', label: 'Dec 19 · 17:25Z' },
  { id: 't3', label: 'Dec 20 · 08:04Z' },
  { id: 't4', label: 'Dec 20 · 08:09–23Z' },
]

function formatSignedDelta(num: number, suffix = ''): string {
  const sign = num < 0 ? '−' : num > 0 ? '+' : ''
  const absVal = Math.abs(num)
  const formatted = Number.isInteger(absVal) ? String(absVal) : absVal.toFixed(2)
  return `${sign}${formatted}${suffix}`
}

export function ActivityAnalyticsPage({ store }: { store: SynoraStore }): JSX.Element {
  const [laneFilter, setLaneFilter] = useState<LaneFilter>('All')
  const [selectedEventId, setSelectedEventId] = useState<string>('sw-ph3-sqlite')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<number>(1)

  const usingLiveEvidence = store.evidence !== null
  const bench = store.demoData.benchmark
  const phase02 = store.evidence?.phase02
  const phase03 = store.evidence?.phase03

  const offWall = phase02?.off.wallSeconds ?? bench.memoryOff.wallTimeSec
  const onWall = phase02?.on.wallSeconds ?? bench.memoryOn.wallTimeSec
  const offSteps = phase02?.off.steps ?? bench.memoryOff.steps
  const onSteps = phase02?.on.steps ?? bench.memoryOn.steps
  const offCalls = phase02?.off.calls ?? bench.memoryOff.toolCalls
  const onCalls = phase02?.on.calls ?? bench.memoryOn.toolCalls
  const offPassed = phase02?.off.passed ?? bench.memoryOff.testsPassed
  const offTotal = phase02?.off.total ?? bench.memoryOff.testsTotal
  const onPassed = phase02?.on.passed ?? bench.memoryOn.testsPassed
  const onTotal = phase02?.on.total ?? bench.memoryOn.testsTotal
  const skippedFailures = phase02?.on.skippedFailures ?? bench.memoryOn.deadEndsAvoided
  const recalledSourceShort = (phase02?.codexSourceId ?? bench.memoryOn.recalledSourceId).slice(0, 8)
  const fixtureCommit = phase02?.fixtureCommit ?? bench.commit

  const deltaWall = phase02?.savingsOffMinusOn.wallSeconds ?? bench.deltasOffMinusOn.wallTimeSec
  const deltaSteps = phase02?.savingsOffMinusOn.steps ?? bench.deltasOffMinusOn.steps
  const deltaCalls = phase02?.savingsOffMinusOn.calls ?? bench.deltasOffMinusOn.toolCalls

  const comparisonRows = useMemo(
    () => [
      {
        label: 'Wall Time (s)',
        off: offWall,
        on: onWall,
        max: Math.max(24, Math.ceil(Math.max(offWall, onWall) + 2)),
        offTxt: `${offWall.toFixed(2)} s`,
        onTxt: `${onWall.toFixed(2)} s`,
        delta: formatSignedDelta(deltaWall, ' s'),
      },
      {
        label: 'Agent Steps',
        off: offSteps,
        on: onSteps,
        max: Math.max(10, onSteps + 2),
        offTxt: String(offSteps),
        onTxt: String(onSteps),
        delta: formatSignedDelta(deltaSteps),
      },
      {
        label: 'Tool Calls',
        off: offCalls,
        on: onCalls,
        max: Math.max(10, onCalls + 2),
        offTxt: String(offCalls),
        onTxt: String(onCalls),
        delta: formatSignedDelta(deltaCalls),
      },
      {
        label: 'Tests Passed',
        off: offPassed,
        on: onPassed,
        max: Math.max(offTotal, onTotal, 5),
        offTxt: `${offPassed}/${offTotal}`,
        onTxt: `${onPassed}/${onTotal}`,
        delta: 'Same',
      },
      {
        label: 'Context Recovered',
        off: 0,
        on: Math.max(1, skippedFailures + 1),
        max: Math.max(3, skippedFailures + 1),
        offTxt: '0',
        onTxt: `${skippedFailures} dead ends + ${recalledSourceShort}…`,
        delta: '+Context',
      },
    ],
    [
      deltaCalls,
      deltaSteps,
      deltaWall,
      offCalls,
      offPassed,
      offSteps,
      offTotal,
      offWall,
      onCalls,
      onPassed,
      onSteps,
      onTotal,
      onWall,
      recalledSourceShort,
      skippedFailures,
    ],
  )

  const timelineEvents = useMemo<DemoTimelineEvent[]>(() => {
    const base = store.demoData.timeline.map((ev) => ({ ...ev }))
    if (store.activity.length === 0) return base

    const mappedLive = store.activity.map<DemoTimelineEvent>((act) => {
      const tone: DemoTimelineEvent['tone'] =
        act.state === 'completed' || act.state === 'acknowledged'
          ? 'teal'
          : act.state === 'failed'
            ? 'amber'
            : 'coral'
      return {
        id: `live-act-${act.sequence}-${act.handoffId.slice(0, 8)}`,
        seq: `#${act.sequence}`,
        lane: 'Local Store',
        col: 't3',
        badge: `Seq #${act.sequence} · ${act.state}`,
        tone,
        title: `${act.handoffId.slice(0, 8)}… (${act.state})`,
        utc: act.occurredAt,
        provenance: 'liveVerified',
        summary: `Live SQLite row #${act.sequence}: ${act.agent} → ${act.recipient} (${act.model}) in state ${act.state} for ${act.task}.`,
        origin: 'Live /api/ui/activity',
        raw: { ...act },
      }
    })

    // Replace the synthetic Local Store seq #1 row with live SQLite rows when live events exist
    const filteredBase = base.filter((ev) => ev.id !== 'sw-ph3-sqlite')
    return [...filteredBase, ...mappedLive]
  }, [store.activity, store.demoData.timeline])

  const visibleLanes = useMemo(
    () => (laneFilter === 'All' ? LANES : LANES.filter((l) => l.id === laneFilter)),
    [laneFilter],
  )

  const visibleEvents = useMemo(
    () =>
      timelineEvents.filter((ev) =>
        laneFilter === 'All' ? true : ev.lane === laneFilter,
      ),
    [laneFilter, timelineEvents],
  )

  const activeEventIndex = useMemo(() => {
    const idx = visibleEvents.findIndex((ev) => ev.id === selectedEventId)
    return idx >= 0 ? idx : 0
  }, [selectedEventId, visibleEvents])

  const selectedEv = visibleEvents[activeEventIndex] ?? timelineEvents[0]!

  useEffect(() => {
    if (!playing || visibleEvents.length === 0) return
    const delayMs = Math.round(1400 / speed)
    const timer = window.setInterval(() => {
      setSelectedEventId((currentId) => {
        const currentIdx = visibleEvents.findIndex((ev) => ev.id === currentId)
        const nextIdx = currentIdx + 1
        if (nextIdx >= visibleEvents.length) {
          setPlaying(false)
          return visibleEvents[visibleEvents.length - 1]?.id ?? currentId
        }
        return visibleEvents[nextIdx]?.id ?? currentId
      })
    }, delayMs)
    return () => window.clearInterval(timer)
  }, [playing, speed, visibleEvents])

  const selectEventByIndex = (idx: number) => {
    const target = visibleEvents[idx]
    if (target) {
      setSelectedEventId(target.id)
    }
  }

  const handleReplay = () => {
    if (visibleEvents.length === 0) return
    setSelectedEventId(visibleEvents[0]!.id)
    setPlaying(true)
  }

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (visibleEvents.length === 0) return
    if (activeEventIndex >= visibleEvents.length - 1) {
      setSelectedEventId(visibleEvents[0]!.id)
    }
    setPlaying(true)
  }

  const barX = 122
  const barMaxW = 166
  const valX = barX + barMaxW + 10

  const benchmarkInspectorItems: TechKvItem[] = [
    ['Evidence Source', usingLiveEvidence ? 'Live GET /api/ui/evidence' : 'DEMO_DATA fallback (API unavailable)'],
    ['Fixture Evidence', `${bench.fixture} · ${bench.agent} · ${bench.model}`],
    ['Starting Commit', fixtureCommit],
    ['Tests & Edits', `${offPassed}/${offTotal} TAP pass · 1 edit · 0 repeated failed edits (both)`],
    [
      'Phase 03 Attempts',
      phase03
        ? `${phase03.openCodeAttempts.length} logged attempts on ${phase03.handoffId.slice(0, 8)}…`
        : '2 logged OpenCode quota/route stops on f91d6c86…',
    ],
  ]

  const eventInspectorItems: TechKvItem[] = [
    ['Lane / Origin', `${selectedEv.lane} · ${selectedEv.origin}`],
    ['Observed UTC', selectedEv.utc],
    ['Live SQLite Rows', store.activity.length > 0 ? `${store.activity.length} row(s) from /api/ui/activity` : '0 live rows (fallback timeline active)'],
  ]

  return (
    <section className="page active p-activity" aria-label="Activity & Analytics">
      <div className="act-top">
        <div className="card" style={{ gap: 8 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Recorded Controlled Fixture Benchmark</span>
              <h2 className="h2">Memory-OFF vs. Memory-ON Comparison</h2>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <ProvenanceBadge
                provenance={usingLiveEvidence ? 'recordedGenuine' : 'simulatedDemo'}
                label={usingLiveEvidence ? 'Live Evidence API' : 'Fallback Snapshot'}
              />
              <span className="tag tag-ink">Archived · {bench.recordedDate}</span>
            </div>
          </div>

          <svg
            viewBox="0 0 600 178"
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="Memory OFF versus Memory ON comparison bars"
          >
            <rect x={barX} y={4} width={10} height={8} rx={2} fill="var(--muted)" />
            <text
              x={barX + 14}
              y={11}
              fontFamily="var(--mono)"
              fontSize={9.5}
              fontWeight={700}
              fill="var(--muted)"
            >
              MEMORY OFF
            </text>
            <rect x={barX + 100} y={4} width={10} height={8} rx={2} fill="var(--teal)" />
            <text
              x={barX + 114}
              y={11}
              fontFamily="var(--mono)"
              fontSize={9.5}
              fontWeight={700}
              fill="var(--teal-ink)"
            >
              MEMORY ON
            </text>
            <text
              x={594}
              y={11}
              textAnchor="end"
              fontFamily="var(--mono)"
              fontSize={9.5}
              fontWeight={700}
              fill="var(--muted)"
            >
              OFF − ON
            </text>

            {comparisonRows.map((row, idx) => {
              const y = 26 + idx * 30
              const offW = Math.max(row.off > 0 ? 8 : 2, Math.round((row.off / row.max) * barMaxW))
              const onW = Math.max(row.on > 0 ? 8 : 2, Math.round((row.on / row.max) * barMaxW))
              const deltaColor =
                row.delta === '+Context'
                  ? 'var(--teal-ink)'
                  : row.delta === 'Same'
                    ? 'var(--ink-2)'
                    : 'var(--amber-ink)'

              return (
                <g key={row.label}>
                  <text
                    x={4}
                    y={y + 13}
                    fontFamily="var(--sans)"
                    fontSize={11}
                    fontWeight={700}
                    fill="var(--ink)"
                  >
                    {row.label}
                  </text>
                  <rect x={barX} y={y} width={barMaxW} height={8} rx={4} fill="var(--surface-3)" />
                  <rect x={barX} y={y} width={offW} height={8} rx={4} fill="var(--muted)" />
                  <rect x={barX} y={y + 11} width={barMaxW} height={8} rx={4} fill="var(--surface-3)" />
                  <rect x={barX} y={y + 11} width={onW} height={8} rx={4} fill="var(--teal)" />
                  <text
                    x={valX}
                    y={y + 7}
                    fontFamily="var(--mono)"
                    fontSize={9.5}
                    fill="var(--ink-2)"
                  >
                    OFF: {row.offTxt}
                  </text>
                  <text
                    x={valX}
                    y={y + 18}
                    fontFamily="var(--mono)"
                    fontSize={9.5}
                    fontWeight={700}
                    fill="var(--teal-ink)"
                  >
                    ON: {row.onTxt}
                  </text>
                  <text
                    x={594}
                    y={y + 13}
                    textAnchor="end"
                    fontFamily="var(--mono)"
                    fontSize={10}
                    fontWeight={700}
                    fill={deltaColor}
                  >
                    {row.delta}
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="callout callout-teal">
            <strong>Honest Value Summary</strong>
            Both runs passed {offPassed}/{offTotal} tests with no wall-time or step savings on this
            small fixture ({offWall.toFixed(2)} s vs {onWall.toFixed(2)} s, {formatSignedDelta(deltaWall, ' s')}).
            The verified value was cross-agent context recovery: Memory ON recalled source{' '}
            <code>{recalledSourceShort}…</code> and skipped {skippedFailures} dead ends before editing.
          </div>

          <TechInspector
            summary="Technical Inspector · Fixture Conditions & Raw Benchmark"
            items={benchmarkInspectorItems}
            json={store.evidence ?? bench}
          />
        </div>

        <div className="card" style={{ gap: 9 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Selected Timeline Node</span>
              <h2 className="h2">{selectedEv.title}</h2>
            </div>
            <ProvenanceBadge provenance={selectedEv.provenance} />
          </div>

          <div className={`slab ${selectedEv.tone}`} style={{ gap: 4 }}>
            <div className="slab-head">
              <span className="slab-title">
                {selectedEv.lane} · {selectedEv.badge}
              </span>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                {selectedEv.utc}
              </span>
            </div>
            <p className="p-sm">{selectedEv.summary}</p>
          </div>

          <div className="chip-strip" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="metric-chip">
              <span className="chip-label">
                <span>SPACE MEMORIES</span>
              </span>
              <span className="chip-value">
                {store.demoData.memoryStats.total} ({store.demoData.memoryStats.struck} struck)
              </span>
            </div>
            <div className="metric-chip">
              <span className="chip-label">
                <span>SQLITE EVENTS</span>
              </span>
              <span className="chip-value">
                {store.activity.length > 0
                  ? `${store.activity.length} live row${store.activity.length === 1 ? '' : 's'}`
                  : 'Fallback (API empty)'}
              </span>
            </div>
          </div>

          <TechInspector
            summary="Technical Inspector · Selected Event Metadata"
            items={eventInspectorItems}
            json={selectedEv.raw}
            style={{ marginTop: 'auto' }}
          />
        </div>
      </div>

      <div className="card graph-surface" style={{ gap: 9 }}>
        <div className="p58-head-row">
          <div>
            <span className="eyebrow">Chronological Cross-System Trace</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="h2">Multi-Lane Execution Swimlane Timeline</h2>
              <span className={`tag ${store.activity.length > 0 ? 'tag-teal' : 'tag-amber'}`}>
                {store.activity.length > 0
                  ? `Live SQLite Synced (${store.activity.length})`
                  : 'Fallback Timeline · Live Activity Empty'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="filter-pills" role="group" aria-label="Filter swimlane by lane">
              {(['All', 'Codex', 'OpenCode', 'Geniffy', 'Local Store'] as const).map((lane) => (
                <button
                  key={lane}
                  type="button"
                  className={`f-pill${laneFilter === lane ? ' active' : ''}`}
                  onClick={() => {
                    setPlaying(false)
                    setLaneFilter(lane)
                  }}
                >
                  {lane === 'All' ? 'All Lanes' : lane}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => void store.refreshActivity()}
              title="Refresh live SQLite activity"
            >
              <SynoraIcon name="replay" size={12} />
              Refresh
            </button>
          </div>
        </div>

        <PlaybackBar
          playing={playing}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onPrev={() => {
            setPlaying(false)
            selectEventByIndex(Math.max(0, activeEventIndex - 1))
          }}
          onNext={() => {
            setPlaying(false)
            selectEventByIndex(Math.min(visibleEvents.length - 1, activeEventIndex + 1))
          }}
          currentStep={activeEventIndex}
          totalSteps={Math.max(1, visibleEvents.length)}
          stepTitles={visibleEvents.map((ev) => `${ev.lane}: ${ev.title}`)}
          onSelectStep={(idx) => {
            setPlaying(false)
            selectEventByIndex(idx)
          }}
          speed={speed}
          onChangeSpeed={setSpeed}
          statusText={`Event ${activeEventIndex + 1} / ${visibleEvents.length}`}
        />

        <div className="p58-swimlane">
          <div className="p58-swim-head">Lane / UTC</div>
          {TIME_COLS.map((col) => (
            <div className="p58-swim-head" key={col.id}>
              {col.label}
            </div>
          ))}

          {visibleLanes.map((lane, laneIdx) => {
            const isLast = laneIdx === visibleLanes.length - 1
            return (
              <div key={lane.id} style={{ display: 'contents' }}>
                <div className={`p58-lane-label${isLast ? ' p58-lane-row-last' : ''}`}>
                  <SynoraIcon name={lane.icon} size={14} />
                  <span>{lane.label}</span>
                </div>
                {TIME_COLS.map((col) => {
                  const events = timelineEvents.filter(
                    (ev) => ev.lane === lane.id && ev.col === col.id,
                  )
                  return (
                    <div
                      key={`${lane.id}-${col.id}`}
                      className={`p58-lane-cell${isLast ? ' p58-lane-row-last' : ''}`}
                    >
                      {events.map((ev) => {
                        const isSelected = ev.id === selectedEv.id
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`p58-ev-node tone-${ev.tone}${isSelected ? ' selected' : ''}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setPlaying(false)
                              setSelectedEventId(ev.id)
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 4,
                              }}
                            >
                              <span
                                className="mono"
                                style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--ink)' }}
                              >
                                {ev.title}
                              </span>
                              <span
                                className={`tag tag-${ev.tone}`}
                                style={{ fontSize: 8.5, padding: '1px 4px' }}
                              >
                                {ev.badge}
                              </span>
                            </div>
                            <span className="mono" style={{ fontSize: 9.5, color: 'var(--muted)' }}>
                              {store.demoData.provenanceLabels[ev.provenance]}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
