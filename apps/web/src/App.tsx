import { useEffect, useMemo, useRef, useState } from 'react'
import { SynoraIcon } from './components/Icons'
import { ActivityAnalyticsPage } from './pages/ActivityAnalyticsPage'
import { AgentManagerPage } from './pages/AgentManagerPage'
import { HandoffCentrePage } from './pages/HandoffCentrePage'
import { HumanReviewPage } from './pages/HumanReviewPage'
import { MemoryExplorerPage } from './pages/MemoryExplorerPage'
import { SettingsIntegrationsPage } from './pages/SettingsIntegrationsPage'
import { TaskWorkspacePage } from './pages/TaskWorkspacePage'
import { WorkspacePage } from './pages/WorkspacePage'
import { DEMO_DATA, useSynoraStore } from './state/useSynoraStore'
import type { PageId } from './state/useSynoraStore'

const NAV_ITEMS: Array<{ id: PageId; label: string }> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'memory', label: 'Memory' },
  { id: 'agents', label: 'Agents' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'handoffs', label: 'Handoffs' },
  { id: 'review', label: 'Review' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
]

interface CommandEntry {
  id: string
  label: string
  tag: string
  page: PageId
}

export function App() {
  const store = useSynoraStore()
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const cmdInputRef = useRef<HTMLInputElement | null>(null)

  const commandItems = useMemo<CommandEntry[]>(() => [
    { id: 'p-workspace', label: 'Workspace — Interactive 2.5D Main Brain & 10-Step Demo', tag: 'Page', page: 'workspace' },
    { id: 'p-memory', label: 'Memory Explorer — Cue Briefing, Search & Lineage', tag: 'Page', page: 'memory' },
    { id: 'p-agents', label: 'Agent Manager — Providers, Models & Fallback Routing', tag: 'Page', page: 'agents' },
    { id: 'p-tasks', label: 'Task Workspace — Prompt Composer & Swarm Graph', tag: 'Page', page: 'tasks' },
    { id: 'p-handoffs', label: 'Handoff Centre — Lifecycle Playback & Context Packages', tag: 'Page', page: 'handoffs' },
    { id: 'p-review', label: 'Human Review — Approval Gate & Correction Diff', tag: 'Page', page: 'review' },
    { id: 'p-activity', label: 'Activity & Analytics — Swimlanes & Memory OFF/ON', tag: 'Page', page: 'activity' },
    { id: 'p-settings', label: 'Settings & Integrations — MCP, Credentials & Theme', tag: 'Page', page: 'settings' },
    ...DEMO_DATA.memories.map((m) => ({
      id: `m-${m.id}`,
      label: `#${m.id} — ${m.title}`,
      tag: m.status === 'struck' ? 'Struck' : 'Memory',
      page: (m.status === 'struck' ? 'review' : 'memory') as PageId,
    })),
    { id: 'h-ph03', label: 'Handoff f91d6c86… — Codex to OpenCode (Pending)', tag: 'Handoff', page: 'handoffs' },
    { id: 'a-oc', label: 'OpenCode 2.4.2 — Free-limit 429 quota block', tag: 'Agent', page: 'agents' },
  ], [])

  const filteredCommands = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase()
    if (!q) return commandItems
    return commandItems.filter((item) => item.label.toLowerCase().includes(q) || item.tag.toLowerCase().includes(q))
  }, [cmdQuery, commandItems])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCmdOpen((prev) => !prev)
        setCmdQuery('')
      } else if (event.key === 'Escape' && cmdOpen) {
        setCmdOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cmdOpen])

  useEffect(() => {
    if (cmdOpen) {
      const id = window.setTimeout(() => cmdInputRef.current?.focus(), 20)
      return () => window.clearTimeout(id)
    }
  }, [cmdOpen])

  const healthMessage = store.healthState === 'pending'
    ? 'Checking API connectivity…'
    : store.healthState === 'connected'
      ? 'Synora API connected.'
      : 'Synora API unavailable. Start the API and reload this page.'

  const providerState = store.status?.provider.state
  const scopeDotClass = store.healthState === 'failed'
    ? 'dot dot-coral'
    : providerState === 'ready'
      ? 'dot dot-teal'
      : providerState === 'unavailable'
        ? 'dot dot-amber'
        : 'dot dot-teal'

  const spaceLabel = store.status?.provider.space ?? 'synora'
  const projectLabel = store.status?.provider.project ?? 'Synora'

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <SynoraIcon name="geniffy" size={16} />
          </div>
          <span className="brand-name">Synora</span>
          <span className="scope-pill" title={healthMessage}>
            <span className={scopeDotClass} />
            {spaceLabel} · {projectLabel}
          </span>
          <span role="status" className="sr-only">{healthMessage}</span>
        </div>

        <nav className="nav-tabs" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-page={item.id}
              className={`nav-tab${store.page === item.id ? ' active' : ''}`}
              aria-current={store.page === item.id ? 'page' : undefined}
              onClick={() => store.setPage(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className="search-box"
            aria-label="Open command search"
            onClick={() => { setCmdOpen(true); setCmdQuery('') }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <SynoraIcon name="search" size={13} />
              <span>Search memories, agents…</span>
            </span>
            <span className="kbd">⌘K</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Toggle light and dark theme"
            title="Toggle light/dark theme"
            onClick={() => store.setTheme(store.theme === 'dark' ? 'light' : 'dark')}
          >
            <SynoraIcon name={store.theme === 'dark' ? 'sun' : 'moon'} size={15} />
          </button>
        </div>
      </header>

      <main style={{ minWidth: 0, minHeight: 0, display: 'grid' }}>
        {store.page === 'workspace' && <WorkspacePage store={store} />}
        {store.page === 'memory' && <MemoryExplorerPage store={store} />}
        {store.page === 'agents' && <AgentManagerPage store={store} />}
        {store.page === 'tasks' && <TaskWorkspacePage store={store} />}
        {store.page === 'handoffs' && <HandoffCentrePage store={store} />}
        {store.page === 'review' && <HumanReviewPage store={store} />}
        {store.page === 'activity' && <ActivityAnalyticsPage store={store} />}
        {store.page === 'settings' && <SettingsIntegrationsPage store={store} />}
      </main>

      {cmdOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false)
          }}
        >
          <div className="cmd-palette" role="dialog" aria-modal="true" aria-label="Search Synora">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
              <SynoraIcon name="search" size={15} />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to page, memory, agent, or handoff…"
                style={{ flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 13 }}
              />
              <button type="button" className="kbd" onClick={() => setCmdOpen(false)}>Esc</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 320, overflowY: 'auto' }}>
              {filteredCommands.length === 0 ? (
                <div className="p-sm" style={{ padding: 8 }}>No matching items.</div>
              ) : filteredCommands.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className="mini-row"
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    textAlign: 'left',
                    ...(idx === 0 ? { borderColor: 'var(--coral)' } : {}),
                  }}
                  onClick={() => {
                    store.setPage(item.page)
                    setCmdOpen(false)
                  }}
                >
                  <span>{item.label}</span>
                  <span className="tag tag-muted">{item.tag}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
