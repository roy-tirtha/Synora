import { useEffect, useMemo, useState, type JSX } from 'react'
import type { UiReviewOverview } from '@synora/contracts'
import { ApiClientError, synoraApi } from '../api/client'
import { ProvenanceBadge, TechInspector, type TechKvItem } from '../components/Common'
import { IsoGate, IsoNode, IsoWire, IsoZone, isoAnchors } from '../components/IsoPrimitives'
import type { SynoraStore } from '../state/useSynoraStore'

type GateNodeId = 'candidate' | 'precheck' | 'gate' | 'recall' | 'rejected'
type CorrectionView = 'before' | 'after'

interface GateStepMeta {
  id: GateNodeId
  shortLabel: string
  title: string
  desc: string
}

interface ReviewFetchState {
  status: 'loading' | 'ready' | 'error'
  data: UiReviewOverview | null
  errorCode: string | null
  errorMessage: string | null
  requestId: string | null
}

function readRecordString(
  rec: Record<string, unknown>,
  keys: readonly string[],
  fallback: string,
): string {
  for (const key of keys) {
    const val = rec[key]
    if (typeof val === 'string' && val.trim().length > 0) return val
    if (typeof val === 'number' && Number.isFinite(val)) return String(val)
  }
  return fallback
}

export function HumanReviewPage({ store }: { store: SynoraStore }): JSX.Element {
  const [gateNode, setGateNode] = useState<GateNodeId>('gate')
  const [correctionView, setCorrectionView] = useState<CorrectionView>('after')
  const [refreshNonce, setRefreshNonce] = useState(0)

  const [reviewFetch, setReviewFetch] = useState<ReviewFetchState>({
    status: 'loading',
    data: null,
    errorCode: null,
    errorMessage: null,
    requestId: null,
  })

  useEffect(() => {
    if (store.statusLoading && refreshNonce === 0) return
    if (store.status?.provider.state === 'unconfigured' && refreshNonce === 0) {
      setReviewFetch({
        status: 'error',
        data: null,
        errorCode: 'not-configured',
        errorMessage: 'Geniffy backend key is not configured in server env.',
        requestId: null,
      })
      return
    }
    const controller = new AbortController()
    setReviewFetch({
      status: 'loading',
      data: null,
      errorCode: null,
      errorMessage: null,
      requestId: null,
    })

    synoraApi
      .fetchReview(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setReviewFetch({
          status: 'ready',
          data,
          errorCode: null,
          errorMessage: null,
          requestId: data.requestId ?? null,
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const code = error instanceof ApiClientError ? error.code : 'unavailable'
        const message =
          error instanceof Error ? error.message : 'Unable to fetch Geniffy Review status.'
        const requestId = error instanceof ApiClientError ? (error.requestId ?? null) : null
        setReviewFetch({
          status: 'error',
          data: null,
          errorCode: code,
          errorMessage: message,
          requestId,
        })
      })

    return () => controller.abort()
  }, [refreshNonce, store.statusLoading, store.status?.provider.state])

  const fallbackReview = store.demoData.review
  const liveData = reviewFetch.status === 'ready' ? reviewFetch.data : null
  const reviewFirst = liveData ? liveData.reviewFirst : fallbackReview.reviewFirst
  const waitingCount = liveData ? liveData.waiting : fallbackReview.waitingCount
  const openFindingsCount = liveData ? liveData.findings.length : fallbackReview.openFindingsCount

  const gateSteps = useMemo<readonly GateStepMeta[]>(
    () => [
      {
        id: 'candidate',
        shortLabel: 'Candidate',
        title: 'Candidate Lesson',
        desc: `A session skill or cross-session finding is proposed (e.g. Skill #${fallbackReview.skill.id} for safe-integer zero retry delay). Currently ${openFindingsCount} cross-session proposals are open.`,
      },
      {
        id: 'precheck',
        shortLabel: 'Pre-Approval',
        title: 'Pre-Approval Check',
        desc: `Verify the candidate is withheld from active agent recall until a human reviewer makes an explicit decision. With review_first: ${String(reviewFirst)}, Skill #${fallbackReview.skill.id} is already live.`,
      },
      {
        id: 'gate',
        shortLabel: 'Human',
        title: 'Human Gate',
        desc: 'Reserved exclusively for human review. Synora never fabricates approvals, auto-approves items, or flips review_first without a supported provider control.',
      },
      {
        id: 'recall',
        shortLabel: 'Active',
        title: 'Active Recall',
        desc: 'Only after explicit human approval in the provider does a withheld proposal enter active Codex and OpenCode recall.',
      },
      {
        id: 'rejected',
        shortLabel: 'Rejected',
        title: 'Rejected',
        desc: 'Rejected candidates stay excluded from agent briefings and future context packages.',
      },
    ],
    [fallbackReview.skill.id, openFindingsCount, reviewFirst],
  )

  const selectedGateStep = gateSteps.find((s) => s.id === gateNode) ?? gateSteps[2]!
  const corr = store.demoData.correction
  const newMemA = store.demoData.memories.find((m) => m.id === 42760)
  const newMemB = store.demoData.memories.find((m) => m.id === 42761)
  const isBefore = correctionView === 'before'

  const observedRows = useMemo(() => {
    if (!liveData) {
      return [
        {
          idLabel: `#${fallbackReview.skill.id}`,
          text: fallbackReview.skill.text,
          status: 'waiting',
          recallState: 'already-live',
          tone: 'tag-amber' as const,
        },
      ]
    }
    const sourceItems = liveData.skills.length > 0 ? liveData.skills : liveData.items
    if (sourceItems.length === 0) {
      return [
        {
          idLabel: `#${fallbackReview.skill.id}`,
          text: fallbackReview.skill.text,
          status: 'waiting',
          recallState: reviewFirst ? 'gated' : 'already-live',
          tone: 'tag-amber' as const,
        },
      ]
    }
    return sourceItems.slice(0, 4).map((entry, idx) => {
      const idStr = readRecordString(entry, ['id', 'skillId'], `item-${idx + 1}`)
      const text = readRecordString(entry, ['text', 'title', 'name', 'rule'], fallbackReview.skill.text)
      const status = readRecordString(entry, ['status', 'state'], 'waiting')
      return {
        idLabel: idStr.startsWith('#') ? idStr : `#${idStr}`,
        text,
        status,
        recallState: reviewFirst ? 'gated' : 'already-live',
        tone: 'tag-amber' as const,
      }
    })
  }, [fallbackReview.skill.id, fallbackReview.skill.text, liveData, reviewFirst])

  // 2.5D Gate geometry (matching polished prototype layout)
  const pCand = { x: 16, y: 74, w: 146, h: 76 }
  const pPre = { x: 186, y: 74, w: 184, h: 76 }
  const pGate = { x: 468, y: 68, w: 168, h: 86 }
  const pActive = { x: 666, y: 40, w: 158, h: 76 }
  const pReject = { x: 666, y: 136, w: 158, h: 76 }

  const aCand = isoAnchors(pCand.x, pCand.y, pCand.w, pCand.h)
  const aPre = isoAnchors(pPre.x, pPre.y, pPre.w, pPre.h)
  const aGate = isoAnchors(pGate.x, pGate.y, pGate.w, pGate.h)
  const aAct = isoAnchors(pActive.x, pActive.y, pActive.w, pActive.h)
  const aRej = isoAnchors(pReject.x, pReject.y, pReject.w, pReject.h)

  const reviewStatusBadge =
    reviewFetch.status === 'ready' ? (
      <ProvenanceBadge provenance="liveVerified" label="Live Review Readout" />
    ) : reviewFetch.status === 'loading' ? (
      <span className="tag tag-muted">Checking /api/ui/review…</span>
    ) : reviewFetch.errorCode === 'not-configured' ? (
      <span className="tag tag-amber">Provider Unconfigured · Verified Baseline</span>
    ) : (
      <span className="tag tag-amber">Provider Unavailable ({reviewFetch.errorCode})</span>
    )

  const reviewInspectorItems: TechKvItem[] = [
    ['Review Endpoint', `GET /api/ui/review -> GET /v1/review · req ${reviewFetch.requestId ?? fallbackReview.reviewRequestId}`],
    ['Findings Endpoint', `GET /v1/findings?project=Synora · ${openFindingsCount} open (baseline req ${fallbackReview.findingsRequestId})`],
    ['Live Fetch Status', reviewFetch.status === 'ready' ? 'connected' : `${reviewFetch.status}${reviewFetch.errorCode ? ` (${reviewFetch.errorCode})` : ''}`],
    ['review_first Flag', String(reviewFirst)],
    ['Waiting Queue Count', String(waitingCount)],
    ['Setter Availability', 'No public API setter for review_first on end-user space'],
  ]

  const correctionInspectorItems: TechKvItem[] = [
    ['Operation', `PATCH /v1/memories/${corr.oldId}`],
    ['Request ID', corr.requestId],
    ['Correction Source', corr.correctionSource],
    ['Verification Search', `req ${store.demoData.memoryStats.searchRequestId}`],
  ]

  return (
    <section className="page active p-review" aria-label="Human Review & Correction">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          className="callout callout-coral"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            padding: '10px 14px',
          }}
        >
          <div>
            <strong>Human Review Gate Remains Open</strong>
            Geniffy space <code>synora</code> currently reports{' '}
            <code>review_first: {String(reviewFirst)}</code> (no public setter available) and{' '}
            <code>{openFindingsCount}</code> open cross-session proposals. Synora never auto-approves,
            simulates, or fabricates a human acceptance.
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {reviewStatusBadge}
            <span className="tag tag-amber">Human Decision Required in Provider</span>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => setRefreshNonce((n) => n + 1)}
              disabled={reviewFetch.status === 'loading'}
            >
              Refresh
            </button>
          </div>
        </div>

        {reviewFetch.status === 'error' ? (
          <div className="callout callout-amber" style={{ padding: '7px 12px' }}>
            <strong>Live Review Endpoint Notice ({reviewFetch.errorCode ?? 'unavailable'})</strong>
            {reviewFetch.errorMessage ?? 'Live /api/ui/review is unavailable.'} Displaying last
            verified read-only space state (<code>review_first: false</code>, <code>0</code> open
            findings, <code>{fallbackReview.waitingCount}</code> waiting).
          </div>
        ) : null}
      </div>

      <div className="review-split">
        <div className="card graph-surface" style={{ gap: 10 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Provider Governance &amp; Approval Pipeline</span>
              <h2 className="h2">Human Approval Gate Workflow</h2>
            </div>
            <span className="tag tag-ink">Read-Only Queue · {waitingCount} Waiting</span>
          </div>

          <div className="iso-stage" style={{ minHeight: 175, maxHeight: 220, cursor: 'default' }}>
            <svg className="iso-svg" viewBox="0 0 840 230" role="img" aria-label="2.5D Human Approval Gate Workflow">
              <IsoZone
                x={6}
                y={6}
                w={828}
                h={218}
                label="HUMAN APPROVAL GATE · READ-ONLY SPACE"
                badge={`${openFindingsCount} Open Proposals`}
                tone="amber"
              />

              <IsoWire
                id="gw-1"
                d={`M ${aCand.right.x} ${aCand.right.y} L ${aPre.left.x} ${aPre.left.y}`}
                tone={gateNode === 'candidate' || gateNode === 'precheck' ? 'teal' : 'ink'}
                animated={gateNode === 'precheck'}
              />
              <IsoWire
                id="gw-2"
                d={`M ${aPre.right.x} ${aPre.right.y} L ${aGate.left.x} ${aGate.left.y}`}
                tone={gateNode === 'gate' ? 'amber' : 'ink'}
                animated={gateNode === 'gate'}
                label="needs human"
                labelX={419}
                labelY={aPre.right.y - 18}
              />
              <IsoWire
                id="gw-3"
                d={`M ${aGate.right.x} ${aGate.right.y - 12} C ${aGate.right.x + 14} 78, ${aAct.left.x - 14} 78, ${aAct.left.x} ${aAct.left.y}`}
                tone={gateNode === 'recall' ? 'teal' : 'muted'}
                dashed
                animated={gateNode === 'recall'}
              />
              <IsoWire
                id="gw-4"
                d={`M ${aGate.right.x} ${aGate.right.y + 12} C ${aGate.right.x + 14} 174, ${aRej.left.x - 14} 174, ${aRej.left.x} ${aRej.left.y}`}
                tone={gateNode === 'rejected' ? 'coral' : 'muted'}
                dashed
                animated={gateNode === 'rejected'}
              />

              <IsoNode
                id="gate-candidate"
                x={pCand.x}
                y={pCand.y}
                w={pCand.w}
                h={pCand.h}
                title="Candidate"
                subtitle={`${openFindingsCount} open`}
                badge={`Queue: ${waitingCount}`}
                tone={gateNode === 'candidate' ? 'teal' : 'ink'}
                icon="brain"
                selected={gateNode === 'candidate'}
                pulse={gateNode === 'candidate'}
                onClick={() => setGateNode('candidate')}
              />
              <IsoNode
                id="gate-precheck"
                x={pPre.x}
                y={pPre.y}
                w={pPre.w}
                h={pPre.h}
                title="Pre-Approval"
                subtitle={`review_first: ${String(reviewFirst)}`}
                badge="Read-Only"
                tone={gateNode === 'precheck' ? 'teal' : 'ink'}
                icon="search"
                selected={gateNode === 'precheck'}
                pulse={gateNode === 'precheck'}
                onClick={() => setGateNode('precheck')}
              />
              <IsoGate
                id="gate-gate"
                x={pGate.x}
                y={pGate.y}
                w={pGate.w}
                h={pGate.h}
                title="Human Gate"
                badge="Gate Open"
                tone="amber"
                selected={gateNode === 'gate'}
                pulse={gateNode === 'gate'}
                onClick={() => setGateNode('gate')}
              />
              <IsoNode
                id="gate-recall"
                x={pActive.x}
                y={pActive.y}
                w={pActive.w}
                h={pActive.h}
                title="Active Recall"
                subtitle="Human approved"
                badge="Gated"
                tone={gateNode === 'recall' ? 'teal' : 'muted'}
                icon="check"
                selected={gateNode === 'recall'}
                dimmed={gateNode !== 'recall'}
                onClick={() => setGateNode('recall')}
              />
              <IsoNode
                id="gate-rejected"
                x={pReject.x}
                y={pReject.y}
                w={pReject.w}
                h={pReject.h}
                title="Rejected"
                subtitle="Stays excluded"
                badge="Withheld"
                tone={gateNode === 'rejected' ? 'coral' : 'muted'}
                icon="close"
                selected={gateNode === 'rejected'}
                dimmed={gateNode !== 'rejected'}
                onClick={() => setGateNode('rejected')}
              />
            </svg>
          </div>

          <div
            className="p58-head-row"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--line-2)',
              borderRadius: 10,
              padding: '9px 11px',
            }}
          >
            <div style={{ flex: 1, minWidth: 200 }}>
              <div className="eyebrow">{selectedGateStep.title}</div>
              <p className="p-sm" style={{ marginTop: 2 }}>
                {selectedGateStep.desc}
              </p>
            </div>
            <div className="p58-seg">
              {gateSteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  className={`p58-seg-btn${gateNode === step.id ? ' active' : ''}`}
                  onClick={() => setGateNode(step.id)}
                >
                  {step.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="tbl">
            <div className="tbl-row head" style={{ gridTemplateColumns: '74px 1fr 90px 118px' }}>
              <span>Item</span>
              <span>Observed Space Record</span>
              <span>Status</span>
              <span>Recall State</span>
            </div>
            {observedRows.map((row) => (
              <div className="tbl-row" key={row.idLabel} style={{ gridTemplateColumns: '74px 1fr 90px 118px' }}>
                <span className="mono" style={{ fontWeight: 700 }}>
                  {row.idLabel}
                </span>
                <span>{row.text}</span>
                <span>
                  <span className={`tag ${row.tone}`}>{row.status}</span>
                </span>
                <span className="mono" style={{ fontSize: 10.5 }}>
                  {row.recallState}
                </span>
              </div>
            ))}
            <div className="tbl-row" style={{ gridTemplateColumns: '74px 1fr 90px 118px' }}>
              <span className="mono" style={{ fontWeight: 700 }}>
                findings
              </span>
              <span>Cross-session proposals in project Synora</span>
              <span>
                <span className="tag tag-muted">{openFindingsCount} open</span>
              </span>
              <span className="mono" style={{ fontSize: 10.5 }}>
                {openFindingsCount === 0 ? 'no candidate' : 'awaiting human'}
              </span>
            </div>
          </div>

          <TechInspector
            summary="Technical Inspector · Review & Findings Readout"
            items={reviewInspectorItems}
            json={
              liveData
                ? {
                    reviewFirst: liveData.reviewFirst,
                    waiting: liveData.waiting,
                    findingsCount: liveData.findings.length,
                    skillsCount: liveData.skills.length,
                    itemsCount: liveData.items.length,
                    requestId: liveData.requestId ?? null,
                  }
                : fallbackReview
            }
          />
        </div>

        <aside className="right-rail">
          <div className="card" style={{ gap: 10, flex: 1 }}>
            <div className="p58-head-row">
              <div>
                <span className="eyebrow">Verified Memory Correction</span>
                <h2 className="h2">Memory Correction Timeline</h2>
              </div>
              <ProvenanceBadge provenance="liveVerified" label="Verified" />
            </div>

            <div className="p58-seg" style={{ width: '100%', justifyContent: 'space-between' }}>
              <button
                type="button"
                className={`p58-seg-btn${isBefore ? ' active-coral' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setCorrectionView('before')}
              >
                Before (#{corr.oldId})
              </button>
              <button
                type="button"
                className={`p58-seg-btn${!isBefore ? ' active-teal' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setCorrectionView('after')}
              >
                After (#42760 &amp; #42761)
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className={`p58-diff-card ${isBefore ? 'is-active-old' : 'is-struck'}`}>
                <div className="slab-head">
                  <span className="slab-title">Memory #{corr.oldId}</span>
                  <span className={`tag ${isBefore ? 'tag-amber' : 'tag-muted'}`}>
                    {isBefore ? 'Superseded (Pre-Patch)' : 'Struck'}
                  </span>
                </div>
                <p className="p-sm p58-diff-text">{corr.oldText}</p>
                <div className="slab-meta">
                  Source: {corr.oldSource} · Original quote retained for audit
                </div>
              </div>

              {isBefore ? (
                <div className="callout callout-amber">
                  <strong>Pre-Correction State</strong>
                  Memory #{corr.oldId} carried the stale assertion that explicit zero selected
                  1000 ms. Replacement facts #42760 and #42761 did not yet exist.
                </div>
              ) : (
                <>
                  <div className="p58-diff-card is-active-new">
                    <div className="slab-head">
                      <span className="slab-title">Memory #42760 (Replacement)</span>
                      <span className="tag tag-teal">Current</span>
                    </div>
                    <p className="p-sm">
                      {newMemA ? newMemA.text : 'Explicit zero retry delay stays 0 ms.'}
                    </p>
                    <div className="slab-meta">
                      Correction source: {corr.correctionSource.slice(0, 8)}…
                    </div>
                  </div>
                  <div className="p58-diff-card is-active-new">
                    <div className="slab-head">
                      <span className="slab-title">Memory #42761 (Replacement)</span>
                      <span className="tag tag-teal">Current</span>
                    </div>
                    <p className="p-sm">
                      {newMemB ? newMemB.text : '1000 ms default applies only to invalid or absent input.'}
                    </p>
                    <div className="slab-meta">
                      Recalled in both REST &amp; native Codex search
                    </div>
                  </div>
                </>
              )}
            </div>

            <TechInspector
              summary="Technical Inspector · PATCH Request & Source IDs"
              items={correctionInspectorItems}
              json={{
                corrected: true,
                already_marked: false,
                correctedAt: corr.correctedAt,
                oldMemory: { id: corr.oldId, status: corr.oldStatus },
                activeReplacements: corr.newIds,
              }}
              style={{ marginTop: 'auto' }}
            />
          </div>
        </aside>
      </div>
    </section>
  )
}
