import type { JSX, ReactNode } from 'react'

export type IconName =
  | 'codex'
  | 'opencode'
  | 'antigravity'
  | 'grok'
  | 'claude'
  | 'gemini'
  | 'openai'
  | 'geniffy'
  | 'github'
  | 'sqlite'
  | 'mcp'
  | 'brain'
  | 'package'
  | 'gate'
  | 'play'
  | 'pause'
  | 'replay'
  | 'reset'
  | 'prev'
  | 'next'
  | 'zoomIn'
  | 'zoomOut'
  | 'fit'
  | 'inspect'
  | 'sun'
  | 'moon'
  | 'search'
  | 'check'
  | 'alert'
  | 'close'
  | 'chevron'
  | 'layers'
  | 'branch'
  | 'worker'

const ICON_ELEMENTS: Record<IconName, ReactNode> = {
  codex: (
    <>
      <polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7 12 2" />
      <polyline points="8.5 10 11 12.5 8.5 15" />
      <line x1="12.5" y1="15" x2="16" y2="15" />
    </>
  ),
  opencode: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <polyline points="8.5 9.5 6 12 8.5 14.5" />
      <polyline points="15.5 9.5 18 12 15.5 14.5" />
      <line x1="13" y1="8.5" x2="11" y2="15.5" />
    </>
  ),
  antigravity: (
    <>
      <path d="M12 3l8 16-8-4-8 4 8-16z" />
      <line x1="12" y1="11" x2="12" y2="15" />
    </>
  ),
  grok: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <line x1="5.5" y1="18.5" x2="18.5" y2="5.5" />
      <path d="M8.5 8.5l7 7" />
    </>
  ),
  claude: (
    <>
      <line x1="12" y1="3" x2="12" y2="21" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
      <line x1="18.4" y1="5.6" x2="5.6" y2="18.4" />
    </>
  ),
  gemini: (
    <path d="M12 3c.7 4.6 4.4 8.3 9 9-4.6.7-8.3 4.4-9 9-.7-4.6-4.4-8.3-9-9 4.6-.7 8.3-4.4 9-9z" />
  ),
  openai: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.5a4.5 4.5 0 0 1 4.3 5.8A4.5 4.5 0 0 1 18.5 16a4.5 4.5 0 0 1-6.5 3.6A4.5 4.5 0 0 1 5.5 16a4.5 4.5 0 0 1 2.2-6.7A4.5 4.5 0 0 1 12 3.5z" />
    </>
  ),
  geniffy: (
    <>
      <path d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z" />
      <path d="M12 12l8-5M12 12v9.5M12 12L4 7" />
      <circle cx="12" cy="12" r="2.2" />
    </>
  ),
  github: (
    <path d="M9 19c-4 1.3-4-2.2-5.5-2.7m11 5.2v-3.5a3 3 0 0 0-.8-2.3c2.8-.3 5.8-1.4 5.8-6.2a4.8 4.8 0 0 0-1.3-3.3 4.5 4.5 0 0 0-.1-3.3s-1.1-.3-3.5 1.3a12.1 12.1 0 0 0-6.4 0C5.8 3.2 4.7 3.5 4.7 3.5a4.5 4.5 0 0 0-.1 3.3A4.8 4.8 0 0 0 3.3 10c0 4.8 3 5.9 5.8 6.2a3 3 0 0 0-.8 2.3V22" />
  ),
  sqlite: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" />
      <path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" />
      <path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" />
    </>
  ),
  mcp: (
    <>
      <path d="M12 22v-5" />
      <path d="M9 8V3" />
      <path d="M15 8V3" />
      <path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z" />
    </>
  ),
  brain: (
    <>
      <path d="M9.5 4a3.5 3.5 0 0 0-3.5 3.5c0 .4.07.78.2 1.13A3.5 3.5 0 0 0 4.5 12a3.5 3.5 0 0 0 2 3.16A3.5 3.5 0 0 0 9.5 20h1.5V4H9.5z" />
      <path d="M14.5 4A3.5 3.5 0 0 1 18 7.5c0 .4-.07.78-.2 1.13A3.5 3.5 0 0 1 19.5 12a3.5 3.5 0 0 1-2 3.16A3.5 3.5 0 0 1 14.5 20H13V4h1.5z" />
    </>
  ),
  package: (
    <>
      <path d="M16.5 9.4l-9-5.19" />
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </>
  ),
  gate: (
    <>
      <path d="M4 20V9a8 8 0 0 1 16 0v11" />
      <line x1="2.5" y1="20" x2="21.5" y2="20" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <circle cx="12" cy="16" r="1.6" />
    </>
  ),
  play: <polygon points="6 4 20 12 6 20 6 4" />,
  pause: (
    <>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </>
  ),
  replay: (
    <>
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
    </>
  ),
  reset: (
    <>
      <line x1="5" y1="5" x2="5" y2="19" />
      <polygon points="19 5 9 12 19 19 19 5" />
    </>
  ),
  prev: <polyline points="15 18 9 12 15 6" />,
  next: <polyline points="9 18 15 12 9 6" />,
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="7.5" />
      <line x1="21" y1="21" x2="16.35" y2="16.35" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="7.5" />
      <line x1="21" y1="21" x2="16.35" y2="16.35" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </>
  ),
  fit: (
    <>
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <polyline points="21 15 21 21 15 21" />
      <polyline points="3 9 3 3 9 3" />
    </>
  ),
  inspect: (
    <>
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2" x2="12" y2="4.5" />
      <line x1="12" y1="19.5" x2="12" y2="22" />
      <line x1="4.93" y1="4.93" x2="6.7" y2="6.7" />
      <line x1="17.3" y1="17.3" x2="19.07" y2="19.07" />
      <line x1="2" y1="12" x2="4.5" y2="12" />
      <line x1="19.5" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="19.07" x2="6.7" y2="17.3" />
      <line x1="17.3" y1="6.7" x2="19.07" y2="4.93" />
    </>
  ),
  moon: (
    <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11z" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7.5" />
      <line x1="21" y1="21" x2="16.35" y2="16.35" />
    </>
  ),
  check: <polyline points="20 6 9 17 4 12" />,
  alert: (
    <>
      <path d="M10.29 3.86L2.82 17a2 2 0 0 0 1.71 3h14.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13.5" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </>
  ),
  close: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  chevron: <polyline points="6 9 12 15 18 9" />,
  layers: (
    <>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </>
  ),
  branch: (
    <>
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </>
  ),
  worker: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="2.5" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <line x1="9" y1="2" x2="9" y2="5" />
      <line x1="15" y1="2" x2="15" y2="5" />
      <line x1="9" y1="19" x2="9" y2="22" />
      <line x1="15" y1="19" x2="15" y2="22" />
      <line x1="2" y1="9" x2="5" y2="9" />
      <line x1="2" y1="15" x2="5" y2="15" />
      <line x1="19" y1="9" x2="22" y2="9" />
      <line x1="19" y1="15" x2="22" y2="15" />
    </>
  ),
}

export function IconGlyphs({ name }: { name: IconName }): JSX.Element {
  return <>{ICON_ELEMENTS[name] ?? ICON_ELEMENTS.layers}</>
}

export function SynoraIcon({
  name,
  size = 16,
  className,
}: {
  name: IconName
  size?: number | undefined
  className?: string | undefined
}): JSX.Element {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <IconGlyphs name={name} />
    </svg>
  )
}
