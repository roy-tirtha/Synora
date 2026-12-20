import type { JSX, KeyboardEvent, ReactNode } from 'react'
import { IconGlyphs, type IconName } from './Icons'

export type IsoTone = 'coral' | 'teal' | 'sage' | 'amber' | 'ink' | 'muted'

interface TonePalette {
  accent: string
  soft: string
  ink: string
  face: string
  stroke: string
}

const TONES: Record<IsoTone, TonePalette> = {
  coral: {
    accent: 'var(--coral)',
    soft: 'var(--coral-soft)',
    ink: 'var(--coral-ink)',
    face: 'var(--surface)',
    stroke: 'var(--edge)',
  },
  teal: {
    accent: 'var(--teal)',
    soft: 'var(--teal-soft)',
    ink: 'var(--teal-ink)',
    face: 'var(--surface)',
    stroke: 'var(--edge)',
  },
  sage: {
    accent: 'var(--sage-ink)',
    soft: 'var(--sage-soft)',
    ink: 'var(--sage-ink)',
    face: 'var(--surface)',
    stroke: 'var(--edge)',
  },
  amber: {
    accent: 'var(--amber)',
    soft: 'var(--amber-soft)',
    ink: 'var(--amber-ink)',
    face: 'var(--surface)',
    stroke: 'var(--edge)',
  },
  ink: {
    accent: 'var(--edge)',
    soft: 'var(--surface-2)',
    ink: 'var(--ink)',
    face: 'var(--surface)',
    stroke: 'var(--edge)',
  },
  muted: {
    accent: 'var(--muted)',
    soft: 'var(--surface-3)',
    ink: 'var(--muted)',
    face: 'var(--surface-2)',
    stroke: 'var(--line-2)',
  },
}

function getTone(tone: IsoTone | undefined): TonePalette {
  return tone ? TONES[tone] : TONES.ink
}

function trunc(str: string | undefined, max: number): string {
  const s = str ?? ''
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

function BadgePill({
  x,
  y,
  text,
  tone,
  alignRight,
}: {
  x: number
  y: number
  text: string | undefined
  tone: TonePalette
  alignRight?: boolean | undefined
}): JSX.Element | null {
  if (!text) return null
  const txt = trunc(text, 18)
  const pw = Math.max(40, txt.length * 6.1 + 14)
  const px = alignRight ? x - pw : x
  return (
    <g>
      <rect
        x={px}
        y={y}
        width={pw}
        height={17}
        rx={4.5}
        fill={tone.soft}
        stroke={tone.accent}
        strokeOpacity={0.4}
        strokeWidth={0.9}
      />
      <text
        x={px + pw / 2}
        y={y + 11.5}
        textAnchor="middle"
        fontFamily="var(--mono)"
        fontSize={8.8}
        fontWeight={700}
        fill={tone.ink}
      >
        {txt.toUpperCase()}
      </text>
    </g>
  )
}

function SvgIcon({
  name,
  x,
  y,
  size,
  color,
}: {
  name: IconName
  x: number
  y: number
  size: number
  color: string
}): JSX.Element {
  const scale = size / 24
  return (
    <g
      transform={`translate(${x},${y}) scale(${scale.toFixed(4)})`}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <IconGlyphs name={name} />
    </g>
  )
}

export function isoAnchors(x: number, y: number, w = 196, h = 78) {
  return {
    left: { x, y: y + h / 2 },
    right: { x: x + w, y: y + h / 2 },
    top: { x: x + w / 2, y },
    bottom: { x: x + w / 2, y: y + h },
    center: { x: x + w / 2, y: y + h / 2 },
  }
}

interface PathMetrics {
  endX: number
  endY: number
  midX: number
  midY: number
  angle: number
}

function parsePathMetrics(d: string): PathMetrics {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []
  let i = 0
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0
  let prevX = 0
  let prevY = 0
  let firstX = 0
  let firstY = 0
  let hasStart = false

  const nextNum = (): number => {
    const raw = tokens[i++]
    return raw !== undefined ? parseFloat(raw) || 0 : 0
  }

  while (i < tokens.length) {
    const cmd = tokens[i]
    if (!cmd || !/^[a-zA-Z]$/.test(cmd)) {
      i += 1
      continue
    }
    i += 1
    if (cmd === 'M' || cmd === 'm') {
      const nx = nextNum()
      const ny = nextNum()
      cx = cmd === 'M' ? nx : cx + nx
      cy = cmd === 'M' ? ny : cy + ny
      sx = cx
      sy = cy
      if (!hasStart) {
        firstX = cx
        firstY = cy
        hasStart = true
      }
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        prevX = cx
        prevY = cy
        const lx = nextNum()
        const ly = nextNum()
        cx = cmd === 'M' ? lx : cx + lx
        cy = cmd === 'M' ? ly : cy + ly
      }
    } else if (cmd === 'L' || cmd === 'l') {
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        prevX = cx
        prevY = cy
        const nx = nextNum()
        const ny = nextNum()
        cx = cmd === 'L' ? nx : cx + nx
        cy = cmd === 'L' ? ny : cy + ny
      }
    } else if (cmd === 'H' || cmd === 'h') {
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        prevX = cx
        prevY = cy
        const nx = nextNum()
        cx = cmd === 'H' ? nx : cx + nx
      }
    } else if (cmd === 'V' || cmd === 'v') {
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        prevX = cx
        prevY = cy
        const ny = nextNum()
        cy = cmd === 'V' ? ny : cy + ny
      }
    } else if (cmd === 'C' || cmd === 'c') {
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        const x1 = nextNum()
        const y1 = nextNum()
        const x2 = nextNum()
        const y2 = nextNum()
        const x = nextNum()
        const y = nextNum()
        const ax2 = cmd === 'C' ? x2 : cx + x2
        const ay2 = cmd === 'C' ? y2 : cy + y2
        const ax = cmd === 'C' ? x : cx + x
        const ay = cmd === 'C' ? y : cy + y
        prevX = ax2 === ax && ay2 === ay ? (cmd === 'C' ? x1 : cx + x1) : ax2
        prevY = ax2 === ax && ay2 === ay ? (cmd === 'C' ? y1 : cy + y1) : ay2
        if (prevX === ax && prevY === ay) {
          prevX = cx
          prevY = cy
        }
        cx = ax
        cy = ay
      }
    } else if (cmd === 'Q' || cmd === 'q') {
      while (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i] ?? '')) {
        const x1 = nextNum()
        const y1 = nextNum()
        const x = nextNum()
        const y = nextNum()
        const ax1 = cmd === 'Q' ? x1 : cx + x1
        const ay1 = cmd === 'Q' ? y1 : cy + y1
        const ax = cmd === 'Q' ? x : cx + x
        const ay = cmd === 'Q' ? y : cy + y
        prevX = ax1 === ax && ay1 === ay ? cx : ax1
        prevY = ax1 === ax && ay1 === ay ? cy : ay1
        cx = ax
        cy = ay
      }
    } else if (cmd === 'Z' || cmd === 'z') {
      prevX = cx
      prevY = cy
      cx = sx
      cy = sy
    }
  }

  return {
    endX: cx,
    endY: cy,
    midX: (firstX + cx) / 2,
    midY: (firstY + cy) / 2,
    angle: Math.atan2(cy - prevY, cx - prevX) || 0,
  }
}

interface InteractiveNodeProps {
  id?: string | undefined
  selected?: boolean | undefined
  dimmed?: boolean | undefined
  onClick?: (() => void) | undefined
  onMouseEnter?: (() => void) | undefined
  onMouseLeave?: (() => void) | undefined
}

function buildInteractiveProps(opts: InteractiveNodeProps) {
  const classes = ['iso-node']
  if (opts.selected) classes.push('is-selected')
  if (opts.dimmed) classes.push('is-dimmed')

  const handleKeyDown = opts.onClick
    ? (e: KeyboardEvent<SVGGElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          opts.onClick?.()
        }
      }
    : undefined

  return {
    className: classes.join(' '),
    ...(opts.id ? { 'data-node-id': opts.id } : {}),
    ...(opts.onClick
      ? {
          tabIndex: 0,
          role: 'button' as const,
          onClick: opts.onClick,
          onKeyDown: handleKeyDown,
        }
      : {}),
    ...(opts.onMouseEnter ? { onMouseEnter: opts.onMouseEnter } : {}),
    ...(opts.onMouseLeave ? { onMouseLeave: opts.onMouseLeave } : {}),
  }
}

export interface IsoZoneProps {
  x: number
  y: number
  w: number
  h: number
  label: string
  badge?: string | undefined
  tone?: IsoTone | undefined
  children?: ReactNode
}

export function IsoZone({
  x,
  y,
  w,
  h,
  label,
  badge,
  tone = 'muted',
  children,
}: IsoZoneProps): JSX.Element {
  const t = getTone(tone)
  return (
    <g className="iso-zone">
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={14}
        fill="var(--surface-2)"
        fillOpacity={0.52}
        stroke="var(--line-2)"
        strokeWidth={1.5}
        strokeDasharray="6 5"
      />
      <path
        d={`M${x + 12} ${y}h14M${x + w - 26} ${y}h14`}
        stroke="var(--muted)"
        strokeOpacity={0.45}
        strokeWidth={1.5}
      />
      <text
        x={x + 14}
        y={y + 18}
        fontFamily="var(--mono)"
        fontSize={9.8}
        fontWeight={700}
        letterSpacing={1.3}
        fill="var(--muted)"
      >
        {label.toUpperCase()}
      </text>
      <BadgePill x={x + w - 12} y={y + 7} text={badge} tone={t} alignRight />
      {children}
    </g>
  )
}

export interface IsoNodeProps extends InteractiveNodeProps {
  x: number
  y: number
  w?: number | undefined
  h?: number | undefined
  title: string
  subtitle?: string | undefined
  badge?: string | undefined
  icon?: IconName | undefined
  tone?: IsoTone | undefined
  pulse?: boolean | undefined
}

export function IsoNode({
  id,
  x,
  y,
  w = 196,
  h = 78,
  title,
  subtitle,
  badge,
  icon,
  tone = 'ink',
  selected,
  dimmed,
  pulse,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: IsoNodeProps): JSX.Element {
  const dx = 7
  const dy = 7
  const t = getTone(tone)
  const stroke = selected ? t.accent : t.stroke
  const sw = selected ? 2.2 : 1.5
  const hasIcon = Boolean(icon)
  const textX = hasIcon ? x + 46 : x + 13
  const compact = h < 74
  const titleY = y + (compact ? 22 : 25)
  const subY = y + (compact ? 37 : 41)
  const badgeStr = badge ? trunc(badge, w <= 190 ? 14 : 18) : ''
  const badgeW = badgeStr ? Math.max(40, badgeStr.length * 6.1 + 14) : 0
  const maxTitle = Math.max(8, Math.floor((w - (textX - x) - 12) / 7.3))
  const subAvailW = compact && badgeW ? Math.max(48, w - (textX - x) - badgeW - 18) : w - (textX - x) - 12
  const maxSub = Math.max(8, Math.floor(subAvailW / 6.3))

  const rightPoints = `${x + w},${y + 5} ${x + w + dx},${y + 5 + dy} ${x + w + dx},${y + h + dy - 4} ${x + w},${y + h - 4}`
  const bottomPoints = `${x + 5},${y + h} ${x + w - 4},${y + h} ${x + w + dx - 4},${y + h + dy} ${x + 5 + dx},${y + h + dy}`

  return (
    <g
      {...buildInteractiveProps({
        id,
        selected,
        dimmed,
        onClick,
        onMouseEnter,
        onMouseLeave,
      })}
    >
      {pulse ? (
        <rect
          className="anim-pulse"
          x={x - 4}
          y={y - 4}
          width={w + 8}
          height={h + 8}
          rx={13}
          fill="none"
          stroke={t.accent}
          strokeWidth={2}
        />
      ) : null}
      <rect
        x={x + dx + 3}
        y={y + dy + 3}
        width={w}
        height={h}
        rx={10}
        fill="var(--edge)"
        fillOpacity={0.1}
      />
      <polygon
        points={rightPoints}
        fill="var(--surface-3)"
        stroke={t.stroke}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <polygon points={rightPoints} fill={t.accent} fillOpacity={0.22} />
      <polygon
        points={bottomPoints}
        fill="var(--surface-3)"
        stroke={t.stroke}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <polygon points={bottomPoints} fill={t.accent} fillOpacity={0.34} />
      <rect
        className="iso-front"
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill={t.face}
        stroke={stroke}
        strokeWidth={sw}
      />
      <path
        d={`M${x + 10} ${y + 2}h${w - 20}`}
        stroke={t.accent}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      {icon ? (
        <>
          <rect
            x={x + 11}
            y={y + (compact ? 11 : 14)}
            width={27}
            height={27}
            rx={7}
            fill={t.soft}
            stroke={t.accent}
            strokeOpacity={0.45}
            strokeWidth={1}
          />
          <SvgIcon
            name={icon}
            x={x + 16.5}
            y={y + (compact ? 16.5 : 19.5)}
            size={16}
            color={t.ink}
          />
        </>
      ) : null}
      <text
        x={textX}
        y={titleY}
        fontFamily="var(--sans)"
        fontSize={12.5}
        fontWeight={800}
        fill="var(--ink)"
      >
        {trunc(title, maxTitle)}
      </text>
      {subtitle ? (
        <text
          x={textX}
          y={subY}
          fontFamily="var(--mono)"
          fontSize={10.2}
          fill="var(--ink-2)"
        >
          {trunc(subtitle, maxSub)}
        </text>
      ) : null}
      <BadgePill x={x + w - 10} y={y + h - 22} text={badgeStr} tone={t} alignRight />
    </g>
  )
}

export interface IsoMainBrainProps extends InteractiveNodeProps {
  x: number
  y: number
  w?: number | undefined
  h?: number | undefined
  title?: string | undefined
  subtitle?: string | undefined
  badge?: string | undefined
  tone?: IsoTone | undefined
  pulse?: boolean | undefined
  pinsCount?: number | undefined
}

export function IsoMainBrain({
  id = 'brain',
  x,
  y,
  w = 204,
  h = 78,
  title = 'Main Brain',
  subtitle = 'Cue router & guard',
  badge = 'Isolated',
  tone = 'teal',
  selected,
  dimmed,
  pulse,
  pinsCount = 5,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: IsoMainBrainProps): JSX.Element {
  const dx = 8
  const dy = 8
  const t = getTone(tone)
  const stroke = selected ? t.accent : t.stroke
  const sw = selected ? 2.2 : 1.5
  const pinCount = Math.max(3, Math.min(7, pinsCount))
  const pinStart = x + 28
  const pinSpan = w - 56
  const pinOffsets = Array.from({ length: pinCount }, (_, idx) =>
    pinStart + (pinCount === 1 ? pinSpan / 2 : (idx * pinSpan) / (pinCount - 1)),
  )

  const rightPoints = `${x + w},${y + 5} ${x + w + dx},${y + 5 + dy} ${x + w + dx},${y + h + dy - 4} ${x + w},${y + h - 4}`
  const bottomPoints = `${x + 5},${y + h} ${x + w - 4},${y + h} ${x + w + dx - 4},${y + h + dy} ${x + 5 + dx},${y + h + dy}`

  return (
    <g
      {...buildInteractiveProps({
        id,
        selected,
        dimmed,
        onClick,
        onMouseEnter,
        onMouseLeave,
      })}
    >
      {pulse ? (
        <rect
          className="anim-pulse"
          x={x - 5}
          y={y - 6}
          width={w + 10}
          height={h + 12}
          rx={14}
          fill="none"
          stroke={t.accent}
          strokeWidth={2}
        />
      ) : null}

      {/* Top & bottom processor status pins */}
      {pinOffsets.map((px, idx) => (
        <g key={idx}>
          <line
            x1={px}
            y1={y - 5}
            x2={px}
            y2={y + 1}
            stroke={t.accent}
            strokeWidth={2.1}
            strokeLinecap="round"
          />
          <circle cx={px} cy={y - 5.5} r={1.8} fill={t.accent} />
          <line
            x1={px + 3}
            y1={y + h + dy}
            x2={px + 3}
            y2={y + h + dy + 5}
            stroke={t.accent}
            strokeOpacity={0.75}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Side status pins */}
      <line x1={x - 5} y1={y + 24} x2={x} y2={y + 24} stroke={t.accent} strokeWidth={2} strokeLinecap="round" />
      <line x1={x - 5} y1={y + 42} x2={x} y2={y + 42} stroke={t.accent} strokeWidth={2} strokeLinecap="round" />
      <line x1={x + w + dx} y1={y + 30} x2={x + w + dx + 5} y2={y + 30} stroke={t.accent} strokeWidth={2} strokeLinecap="round" />
      <line x1={x + w + dx} y1={y + 48} x2={x + w + dx + 5} y2={y + 48} stroke={t.accent} strokeWidth={2} strokeLinecap="round" />

      {/* Ground shadow & layered 2.5D substrate */}
      <rect
        x={x + dx + 4}
        y={y + dy + 4}
        width={w}
        height={h}
        rx={10}
        fill="var(--edge)"
        fillOpacity={0.12}
      />
      <polygon
        points={rightPoints}
        fill="var(--surface-3)"
        stroke={t.stroke}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <polygon points={rightPoints} fill={t.accent} fillOpacity={0.28} />
      <polygon
        points={bottomPoints}
        fill="var(--surface-3)"
        stroke={t.stroke}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <polygon points={bottomPoints} fill={t.accent} fillOpacity={0.38} />

      {/* Main processor face + raised inner orchestrator die */}
      <rect
        className="iso-front"
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill={t.face}
        stroke={stroke}
        strokeWidth={sw}
      />
      <rect
        x={x + 5}
        y={y + 5}
        width={w - 10}
        height={h - 10}
        rx={7}
        fill="none"
        stroke={t.accent}
        strokeOpacity={0.32}
        strokeWidth={1}
        strokeDasharray="4 3"
      />
      <path
        d={`M${x + 12} ${y + 2}h${w - 24}`}
        stroke={t.accent}
        strokeWidth={2.6}
        strokeLinecap="round"
      />

      {/* Core emblem */}
      <rect
        x={x + 12}
        y={y + 14}
        width={30}
        height={30}
        rx={8}
        fill={t.soft}
        stroke={t.accent}
        strokeWidth={1.3}
      />
      <SvgIcon name="brain" x={x + 18} y={y + 20} size={18} color={t.ink} />

      <text
        x={x + 50}
        y={y + 26}
        fontFamily="var(--sans)"
        fontSize={12.8}
        fontWeight={800}
        fill="var(--ink)"
      >
        {trunc(title, 18)}
      </text>
      {subtitle ? (
        <text
          x={x + 50}
          y={y + 42}
          fontFamily="var(--mono)"
          fontSize={10.2}
          fill="var(--ink-2)"
        >
          {trunc(subtitle, 22)}
        </text>
      ) : null}
      <BadgePill x={x + w - 10} y={y + h - 22} text={badge} tone={t} alignRight />
    </g>
  )
}

export interface IsoVaultProps extends InteractiveNodeProps {
  x: number
  y: number
  w?: number | undefined
  h?: number | undefined
  title?: string | undefined
  count?: string | undefined
  status?: string | undefined
  tone?: IsoTone | undefined
  pulse?: boolean | undefined
}

export function IsoVault({
  id,
  x,
  y,
  w = 168,
  h = 96,
  title = 'Geniffy Vault',
  count = 'VAULT',
  status,
  tone = 'teal',
  selected,
  dimmed,
  pulse,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: IsoVaultProps): JSX.Element {
  const t = getTone(tone)
  const cx = x + w / 2
  const rx = w * 0.44
  const ry = 13
  const stroke = selected ? t.accent : t.stroke
  const sw = selected ? 2.2 : 1.5
  const topY = y + 16

  const renderDisc = (discTopY: number, tintOpacity: number) => {
    const discH = 20
    const d = `M${cx - rx} ${discTopY}v${discH}A${rx} ${ry} 0 0 0 ${cx + rx} ${discTopY + discH}v-${discH}Z`
    return (
      <g>
        <path
          d={d}
          fill="var(--surface-3)"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <path d={d} fill={t.accent} fillOpacity={tintOpacity} />
        <ellipse
          cx={cx}
          cy={discTopY}
          rx={rx}
          ry={ry}
          fill={t.face}
          stroke={stroke}
          strokeWidth={sw}
        />
      </g>
    )
  }

  return (
    <g
      {...buildInteractiveProps({
        id,
        selected,
        dimmed,
        onClick,
        onMouseEnter,
        onMouseLeave,
      })}
    >
      {pulse ? (
        <ellipse
          className="anim-pulse"
          cx={cx}
          cy={y + h / 2}
          rx={rx + 8}
          ry={h / 2 + 4}
          fill="none"
          stroke={t.accent}
          strokeWidth={2}
        />
      ) : null}
      <ellipse
        cx={cx + 4}
        cy={y + h - 4}
        rx={rx + 4}
        ry={ry + 2}
        fill="var(--edge)"
        fillOpacity={0.12}
      />
      {renderDisc(topY + 42, 0.34)}
      {renderDisc(topY + 21, 0.24)}
      {renderDisc(topY, 0.14)}
      <ellipse
        cx={cx}
        cy={topY}
        rx={rx * 0.68}
        ry={ry * 0.56}
        fill={t.soft}
        stroke={t.accent}
        strokeWidth={1}
      />
      <text
        x={cx}
        y={topY + 3.5}
        textAnchor="middle"
        fontFamily="var(--mono)"
        fontSize={10}
        fontWeight={800}
        fill={t.ink}
      >
        {count}
      </text>
      <rect
        x={x + 12}
        y={y + h - 22}
        width={w - 24}
        height={22}
        rx={6}
        fill={t.face}
        stroke={stroke}
        strokeWidth={1.3}
      />
      <text
        x={x + 20}
        y={y + h - 7.5}
        fontFamily="var(--sans)"
        fontSize={11}
        fontWeight={800}
        fill="var(--ink)"
      >
        {trunc(title, 16)}
      </text>
      {status ? (
        <text
          x={x + w - 19}
          y={y + h - 7.5}
          textAnchor="end"
          fontFamily="var(--mono)"
          fontSize={9}
          fontWeight={700}
          fill={t.ink}
        >
          {trunc(status, 10)}
        </text>
      ) : null}
    </g>
  )
}

export interface IsoPackageProps extends InteractiveNodeProps {
  x: number
  y: number
  w?: number | undefined
  h?: number | undefined
  title?: string | undefined
  subtitle?: string | undefined
  badge?: string | undefined
  tone?: IsoTone | undefined
  pulse?: boolean | undefined
}

export function IsoPackage({
  id,
  x,
  y,
  w = 180,
  h = 84,
  title = 'Context Package',
  subtitle,
  badge,
  tone = 'coral',
  selected,
  dimmed,
  pulse,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: IsoPackageProps): JSX.Element {
  const t = getTone(tone)
  const stroke = selected ? t.accent : t.stroke
  const sw = selected ? 2.2 : 1.5
  const maxPkgTitle = Math.max(8, Math.floor((w - 58) / 7.2))
  const maxPkgSub = Math.max(8, Math.floor((w - 58) / 6.2))
  const pkgBadge = badge ? trunc(badge, w <= 190 ? 15 : 18) : ''
  const pkgTitleY = y + Math.round(h * 0.57)
  const pkgSubY = y + Math.round(h * 0.78)

  return (
    <g
      {...buildInteractiveProps({
        id,
        selected,
        dimmed,
        onClick,
        onMouseEnter,
        onMouseLeave,
      })}
    >
      {pulse ? (
        <rect
          className="anim-pulse"
          x={x - 4}
          y={y - 4}
          width={w + 8}
          height={h + 8}
          rx={13}
          fill="none"
          stroke={t.accent}
          strokeWidth={2}
        />
      ) : null}
      <rect
        x={x + 8}
        y={y + 8}
        width={w}
        height={h}
        rx={9}
        fill="var(--surface-3)"
        stroke={t.stroke}
        strokeWidth={1.2}
      />
      <rect
        x={x + 4}
        y={y + 4}
        width={w}
        height={h}
        rx={9}
        fill={t.soft}
        stroke={t.stroke}
        strokeWidth={1.2}
      />
      <rect
        className="iso-front"
        x={x}
        y={y}
        width={w}
        height={h}
        rx={9}
        fill={t.face}
        stroke={stroke}
        strokeWidth={sw}
      />
      <rect
        x={x + 26}
        y={y}
        width={12}
        height={h}
        fill={t.soft}
        stroke={t.accent}
        strokeOpacity={0.45}
        strokeWidth={0.9}
      />
      <rect
        x={x}
        y={y + 22}
        width={w}
        height={10}
        fill={t.soft}
        stroke={t.accent}
        strokeOpacity={0.45}
        strokeWidth={0.9}
      />
      <circle
        cx={x + 32}
        cy={y + 27}
        r={9}
        fill={t.accent}
        stroke={t.stroke}
        strokeWidth={1.3}
      />
      <SvgIcon name="package" x={x + 26} y={y + 21} size={12} color="#ffffff" />
      <text
        x={x + 48}
        y={pkgTitleY}
        fontFamily="var(--sans)"
        fontSize={12}
        fontWeight={800}
        fill="var(--ink)"
      >
        {trunc(title, maxPkgTitle)}
      </text>
      {subtitle ? (
        <text
          x={x + 48}
          y={pkgSubY}
          fontFamily="var(--mono)"
          fontSize={9.8}
          fill="var(--ink-2)"
        >
          {trunc(subtitle, maxPkgSub)}
        </text>
      ) : null}
      <BadgePill x={x + w - 8} y={y + 5} text={pkgBadge} tone={t} alignRight />
    </g>
  )
}

export interface IsoGateProps extends InteractiveNodeProps {
  x: number
  y: number
  w?: number | undefined
  h?: number | undefined
  title?: string | undefined
  badge?: string | undefined
  tone?: IsoTone | undefined
  pulse?: boolean | undefined
}

export function IsoGate({
  id,
  x,
  y,
  w = 172,
  h = 84,
  title = 'Approval Gate',
  badge,
  tone = 'amber',
  selected,
  dimmed,
  pulse,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: IsoGateProps): JSX.Element {
  const t = getTone(tone)
  const stroke = selected ? t.accent : t.stroke
  const sw = selected ? 2.2 : 1.5

  const plinthPoints = `${x + 6},${y + h} ${x + w + 4},${y + h} ${x + w + 10},${y + h + 6} ${x + 12},${y + h + 6}`
  const lintelPoints = `${x + 6},${y + 6} ${x + w - 2},${y + 6} ${x + w + 5},${y + 12} ${x + w + 5},${y + 28} ${x + w - 2},${y + 24} ${x + 6},${y + 24}`

  return (
    <g
      {...buildInteractiveProps({
        id,
        selected,
        dimmed,
        onClick,
        onMouseEnter,
        onMouseLeave,
      })}
    >
      {pulse ? (
        <rect
          className="anim-pulse"
          x={x - 4}
          y={y - 4}
          width={w + 8}
          height={h + 8}
          rx={13}
          fill="none"
          stroke={t.accent}
          strokeWidth={2}
        />
      ) : null}
      <polygon
        points={plinthPoints}
        fill="var(--surface-3)"
        stroke={stroke}
        strokeWidth={1.2}
      />
      <rect
        x={x + 10}
        y={y + 20}
        width={18}
        height={h - 20}
        rx={3}
        fill={t.soft}
        stroke={stroke}
        strokeWidth={sw}
      />
      <rect
        x={x + w - 28}
        y={y + 20}
        width={18}
        height={h - 20}
        rx={3}
        fill={t.soft}
        stroke={stroke}
        strokeWidth={sw}
      />
      <line
        x1={x + 28}
        y1={y + 48}
        x2={x + w - 28}
        y2={y + 48}
        stroke={t.accent}
        strokeWidth={3.5}
        strokeDasharray="7 4"
      />
      <polygon
        points={lintelPoints}
        fill="var(--surface-3)"
        stroke={stroke}
        strokeWidth={1.3}
      />
      <rect
        className="iso-front"
        x={x}
        y={y}
        width={w}
        height={26}
        rx={7}
        fill={t.face}
        stroke={stroke}
        strokeWidth={sw}
      />
      <SvgIcon name="gate" x={x + 9} y={y + 5} size={16} color={t.ink} />
      <text
        x={x + 30}
        y={y + 17}
        fontFamily="var(--sans)"
        fontSize={11.5}
        fontWeight={800}
        fill="var(--ink)"
      >
        {trunc(title, 18)}
      </text>
      <BadgePill x={x + w / 2 + 44} y={y + h - 22} text={badge} tone={t} alignRight />
    </g>
  )
}

export interface IsoWireProps {
  id?: string | undefined
  d: string
  from?: string | undefined
  to?: string | undefined
  tone?: IsoTone | undefined
  label?: string | undefined
  labelX?: number | undefined
  labelY?: number | undefined
  dashed?: boolean | undefined
  animated?: boolean | undefined
  highlighted?: boolean | undefined
  dimmed?: boolean | undefined
  arrow?: boolean | undefined
  speed?: number | undefined
}

export function IsoWire({
  id,
  d,
  from,
  to,
  tone = 'ink',
  label,
  labelX,
  labelY,
  dashed,
  animated,
  highlighted,
  dimmed,
  arrow = true,
  speed = 1,
}: IsoWireProps): JSX.Element {
  const t = getTone(tone)
  const color = tone === 'muted' ? 'var(--muted)' : t.accent
  const metrics = parsePathMetrics(d)
  const classes = ['iso-wire']
  if (dimmed) classes.push('is-dimmed')
  if (highlighted) classes.push('is-highlighted')

  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1
  const dashDuration = `${(1.15 / safeSpeed).toFixed(2)}s`
  const beadDuration = `${(2 / safeSpeed).toFixed(2)}s`

  const size = 7.5
  const a1 = metrics.angle + Math.PI * 0.82
  const a2 = metrics.angle - Math.PI * 0.82
  const arrowPoints = `${metrics.endX.toFixed(1)},${metrics.endY.toFixed(1)} ${(metrics.endX + Math.cos(a1) * size).toFixed(1)},${(metrics.endY + Math.sin(a1) * size).toFixed(1)} ${(metrics.endX + Math.cos(a2) * size).toFixed(1)},${(metrics.endY + Math.sin(a2) * size).toFixed(1)}`

  const lx = labelX ?? metrics.midX
  const ly = labelY ?? metrics.midY - 8
  const txt = label ? trunc(label, 24) : ''
  const lw = txt ? Math.max(46, txt.length * 6 + 14) : 0

  return (
    <g
      className={classes.join(' ')}
      {...(id ? { 'data-wire-id': id } : {})}
      {...(from ? { 'data-from': from } : {})}
      {...(to ? { 'data-to': to } : {})}
    >
      <path
        className={`iso-wire-path${animated ? ' anim-wire' : ''}`}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={highlighted ? 3 : 2}
        strokeLinecap="round"
        strokeDasharray={dashed && !animated ? '6 5' : undefined}
        style={animated ? { animationDuration: dashDuration } : undefined}
      />
      {arrow ? <polygon points={arrowPoints} fill={color} /> : null}
      {animated ? (
        <circle
          className="anim-bead"
          r={3.6}
          fill={color}
          stroke="var(--surface)"
          strokeWidth={1.2}
        >
          <animateMotion dur={beadDuration} repeatCount="indefinite" path={d} />
        </circle>
      ) : null}
      {txt ? (
        <g>
          <rect
            x={lx - lw / 2}
            y={ly - 9}
            width={lw}
            height={17}
            rx={5}
            fill="var(--surface)"
            stroke={color}
            strokeOpacity={0.55}
            strokeWidth={1}
          />
          <text
            x={lx}
            y={ly + 3}
            textAnchor="middle"
            fontFamily="var(--mono)"
            fontSize={9}
            fontWeight={700}
            fill={t.ink}
          >
            {txt}
          </text>
        </g>
      ) : null}
    </g>
  )
}
