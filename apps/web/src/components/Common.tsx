import { useEffect, type JSX, type ReactNode } from 'react'
import { DEMO_DATA, type ProvenanceKey } from '../state/useSynoraStore'
import { SynoraIcon } from './Icons'

export type TechKvItem = [string, string | number | boolean | null | undefined]

export interface TechInspectorProps {
  summary?: string | undefined
  items?: TechKvItem[] | undefined
  json?: unknown | undefined
  defaultOpen?: boolean | undefined
  className?: string | undefined
  style?: React.CSSProperties | undefined
  children?: ReactNode
}

export function TechInspector({
  summary = 'Technical Inspector & Raw JSON',
  items,
  json,
  defaultOpen = false,
  className,
  style,
  children,
}: TechInspectorProps): JSX.Element {
  const formattedJson = json === undefined
    ? null
    : typeof json === 'string'
      ? json
      : JSON.stringify(json, null, 2)

  return (
    <details
      className={className ? `tech-inspector ${className}` : 'tech-inspector'}
      open={defaultOpen || undefined}
      style={style}
    >
      <summary>{summary}</summary>
      <div className="tech-inspector-body">
        {items && items.length > 0
          ? items.map(([k, v], idx) => (
              <div className="p14-kv" key={`${k}-${idx}`}>
                <span className="p14-kv-k">{k}</span>
                <span className="p14-kv-v">{v === null || v === undefined ? '—' : String(v)}</span>
              </div>
            ))
          : null}
        {children}
        {formattedJson !== null ? <pre className="code-pre">{formattedJson}</pre> : null}
      </div>
    </details>
  )
}

export interface PlaybackBarProps {
  playing: boolean
  onTogglePlay?: (() => void) | undefined
  onPlay?: (() => void) | undefined
  onPause?: (() => void) | undefined
  onPrev?: (() => void) | undefined
  onNext?: (() => void) | undefined
  onReplay?: (() => void) | undefined
  onReset?: (() => void) | undefined
  currentStep: number
  totalSteps: number
  onSelectStep?: ((index: number) => void) | undefined
  stepTitles?: string[] | undefined
  statusText?: string | undefined
  speed?: number | undefined
  onChangeSpeed?: ((speed: number) => void) | undefined
  extraDots?: ReactNode
  className?: string | undefined
}

const SPEED_OPTIONS = [0.5, 1, 2]

export function PlaybackBar({
  playing,
  onTogglePlay,
  onPlay,
  onPause,
  onPrev,
  onNext,
  onReplay,
  onReset,
  currentStep,
  totalSteps,
  onSelectStep,
  stepTitles,
  statusText,
  speed = 1,
  onChangeSpeed,
  extraDots,
  className,
}: PlaybackBarProps): JSX.Element {
  const handlePlayPause = () => {
    if (onTogglePlay) {
      onTogglePlay()
    } else if (playing) {
      onPause?.()
    } else {
      onPlay?.()
    }
  }

  return (
    <div className={className ? `playback-bar ${className}` : 'playback-bar'}>
      <div className="playback-controls">
        {onPrev ? (
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={onPrev}
            disabled={currentStep <= 0}
            title="Previous step"
          >
            <SynoraIcon name="prev" size={13} />
            Prev
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={handlePlayPause}
          title={playing ? 'Pause playback' : 'Play'}
        >
          <SynoraIcon name={playing ? 'pause' : 'play'} size={13} />
          {playing ? 'Pause' : 'Play'}
        </button>
        {onNext ? (
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={onNext}
            disabled={currentStep >= totalSteps - 1}
            title="Next step"
          >
            Next
            <SynoraIcon name="next" size={13} />
          </button>
        ) : null}
        {onReplay ? (
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={onReplay}
            title="Replay from step 1"
          >
            <SynoraIcon name="replay" size={12} />
            Replay
          </button>
        ) : null}
        {onReset ? (
          <button
            type="button"
            className="btn btn-sm btn-subtle"
            onClick={onReset}
            title="Reset"
          >
            <SynoraIcon name="reset" size={12} />
            Reset
          </button>
        ) : null}
      </div>

      <div className="step-dots">
        {Array.from({ length: totalSteps }, (_, idx) => {
          const isActive = idx === currentStep
          const isDone = idx < currentStep
          const dotClass = isActive ? 'step-dot active' : isDone ? 'step-dot done' : 'step-dot'
          const stepTitle = stepTitles?.[idx] ?? `Step ${idx + 1}`
          return (
            <button
              key={idx}
              type="button"
              className={dotClass}
              onClick={() => onSelectStep?.(idx)}
              title={stepTitle}
              aria-label={stepTitle}
              aria-current={isActive ? 'step' : undefined}
            >
              {idx + 1}
            </button>
          )
        })}
        {extraDots}
      </div>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        {onChangeSpeed ? (
          <div className="speed-pills" role="group" aria-label="Playback speed">
            {SPEED_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className={`speed-pill${speed === s ? ' active' : ''}`}
                onClick={() => onChangeSpeed(s)}
                aria-pressed={speed === s}
              >
                {s}x
              </button>
            ))}
          </div>
        ) : null}
        {statusText ? (
          <span
            className="mono"
            style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-2)', whiteSpace: 'nowrap' }}
          >
            {statusText}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export type ProvenanceInput =
  | ProvenanceKey
  | 'live'
  | 'recorded'
  | 'simulation'
  | 'planned'

function normalizeProvenance(input: ProvenanceInput): ProvenanceKey {
  if (input === 'live') return 'liveVerified'
  if (input === 'recorded') return 'recordedGenuine'
  if (input === 'simulation') return 'simulatedDemo'
  if (input === 'planned') return 'unavailablePlanned'
  return input
}

export function ProvenanceBadge({
  provenance,
  label,
  className,
}: {
  provenance: ProvenanceInput
  label?: string | undefined
  className?: string | undefined
}): JSX.Element {
  const key = normalizeProvenance(provenance)
  const text = label ?? DEMO_DATA.provenanceLabels[key]
  const toneClass =
    key === 'liveVerified'
      ? 'tag-teal'
      : key === 'recordedGenuine'
        ? 'tag-sage'
        : key === 'simulatedDemo'
          ? 'tag-coral'
          : 'tag-muted'

  return <span className={className ? `tag ${toneClass} ${className}` : `tag ${toneClass}`}>{text}</span>
}

export interface ConfirmMutationModalProps {
  open: boolean
  title: string
  description?: string | undefined
  endpointLabel?: string | undefined
  targetId?: string | number | undefined
  payload: unknown
  confirmLabel?: string | undefined
  cancelLabel?: string | undefined
  busy?: boolean | undefined
  error?: string | null | undefined
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export function ConfirmMutationModal({
  open,
  title,
  description,
  endpointLabel,
  targetId,
  payload,
  confirmLabel = 'Confirm & Submit',
  cancelLabel = 'Cancel',
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmMutationModalProps): JSX.Element | null {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onCancel])

  if (!open) return null

  const formattedPayload =
    typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2)

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onCancel()
        }
      }}
    >
      <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
        <div className="p58-head-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="tag tag-amber">Human Confirmation Required</span>
            {targetId !== undefined ? (
              <span className="tag tag-ink">Target #{String(targetId)}</span>
            ) : null}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
          >
            <SynoraIcon name="close" size={14} />
          </button>
        </div>

        <div>
          <h2 id="confirmModalTitle" className="h2">
            {title}
          </h2>
          {description ? (
            <p className="p-sm" style={{ marginTop: 4 }}>
              {description}
            </p>
          ) : null}
        </div>

        {endpointLabel ? (
          <div className="p58-kv">
            <span className="p58-kv-k">Operation</span>
            <span className="p58-kv-v">{endpointLabel}</span>
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="eyebrow">Exact Payload to Submit</span>
          <pre className="code-pre">{formattedPayload}</pre>
        </div>

        {error ? (
          <div className="callout callout-coral">
            <strong>Mutation Failed</strong>
            {error}
          </div>
        ) : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
          <button type="button" className="btn btn-subtle" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void onConfirm()} disabled={busy}>
            <SynoraIcon name="check" size={14} />
            {busy ? 'Submitting…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
