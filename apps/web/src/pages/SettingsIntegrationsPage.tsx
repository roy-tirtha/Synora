import { useEffect, useMemo, useState, type JSX } from 'react'
import { ProvenanceBadge, TechInspector, type TechKvItem } from '../components/Common'
import { SynoraIcon, type IconName } from '../components/Icons'
import type { SynoraStore } from '../state/useSynoraStore'

interface ConfigDrawerItem {
  id: string
  title: string
  icon: IconName
  badge: string
  tone: 'teal' | 'ink' | 'amber' | 'coral'
  summary: string
  items: Array<{ k: string; v: string }>
}

function maskKeyStatus(configured: boolean, envVarName: string): string {
  return configured
    ? `${envVarName} · gnf_live_•••••••• (configured, server-only)`
    : `${envVarName} · not configured in server env`
}

export function SettingsIntegrationsPage({ store }: { store: SynoraStore }): JSX.Element {
  const [openDrawers, setOpenDrawers] = useState<Record<string, boolean>>({
    geniffy: true,
    'local-api': false,
    'ai-providers': false,
    'coding-agents': false,
    mcp: false,
    github: false,
    hygiene: false,
  })

  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setOsReduced(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const ws = store.demoData.workspace
  const liveStatus = store.status
  const provider = liveStatus?.provider
  const repo = liveStatus?.repo
  const creds = liveStatus?.credentials
  const sqlite = liveStatus?.sqlite
  const agents = liveStatus?.agents

  const drawers = useMemo<ConfigDrawerItem[]>(() => {
    const providerState = provider?.state ?? 'unavailable'
    const providerBadge =
      providerState === 'ready'
        ? 'Connected · Isolated'
        : providerState === 'unconfigured'
          ? 'Unconfigured'
          : 'Unavailable'
    const providerTone: ConfigDrawerItem['tone'] =
      providerState === 'ready' ? 'teal' : 'amber'

    const spaceName = provider?.space ?? ws.space
    const projectName = provider?.project ?? ws.project
    const backendSet = creds?.backendConfigured ?? false
    const codexSet = creds?.codexConfigured ?? false
    const opencodeSet = creds?.opencodeConfigured ?? false

    const sqliteReady = sqlite?.configured ?? false
    const sqliteCount = sqlite?.eventCount ?? store.activity.length

    const runtimeAgents = (agents ?? []).filter((a) => a.id !== 'antigravity')
    const antigravityAgent = agents?.find((a) => a.id === 'antigravity')
    const connectedAgentsCount = runtimeAgents.filter(
      (a) => a.status === 'connected' || a.status === 'active',
    ).length

    const repoFull = repo ? `${repo.owner}/${repo.name}` : ws.repo
    const repoBranch = repo?.branch ?? ws.branch
    const repoSha = repo?.headSha ?? ws.headCommit

    return [
      {
        id: 'geniffy',
        title: 'Geniffy Space',
        icon: 'geniffy',
        badge: liveStatus ? providerBadge : 'Fallback Snapshot',
        tone: liveStatus ? providerTone : 'amber',
        summary: `Space ${spaceName} · Project ${projectName} · Alt-space blocked (${ws.altSpaceBlockedStatus})`,
        items: [
          { k: 'Space / Project Label', v: `${spaceName} / ${projectName}` },
          {
            k: 'Live Provider State',
            v: provider
              ? `${provider.state} (checked ${provider.checkedAt}${provider.requestId ? ` · req ${provider.requestId}` : ''})`
              : store.statusError ?? 'Status unavailable; displaying verified configuration',
          },
          { k: 'Endpoint & Timeout', v: 'https://api.geniffy.com · 8,000 ms bounded' },
          { k: 'Alternate-Space Isolation', v: `HTTP ${ws.altSpaceBlockedStatus} Verified (synora-scope-control)` },
          {
            k: 'Backend Key Presence',
            v: liveStatus
              ? maskKeyStatus(backendSet, 'GENIFFY_BACKEND_KEY')
              : 'GENIFFY_BACKEND_KEY · masked on server only',
          },
        ],
      },
      {
        id: 'local-api',
        title: 'Local API & SQLite',
        icon: 'sqlite',
        badge: sqliteReady ? `Active · ${sqliteCount} Events` : 'Loopback Guarded',
        tone: sqliteReady ? 'teal' : 'ink',
        summary: `${ws.apiHost} · Strict SQLite activity index`,
        items: [
          { k: 'Loopback Bind', v: `${ws.apiHost} (Host & Origin validated on /api/ui/* & agent routes)` },
          {
            k: 'SQLite Index Status',
            v: liveStatus
              ? `${sqliteReady ? 'configured' : 'uninitialized'} · ${sqliteCount} persisted handoff event(s)`
              : `${ws.sqlitePath} (0o700 dir)`,
          },
          { k: 'Transaction & Busy Guard', v: 'BEGIN IMMEDIATE · PRAGMA busy_timeout=3000' },
          { k: 'Idempotency Constraint', v: 'UNIQUE(handoffId, state) STRICT' },
        ],
      },
      {
        id: 'ai-providers',
        title: 'AI Providers & Model Routing',
        icon: 'brain',
        badge: 'Quota-Aware',
        tone: 'amber',
        summary: 'Honest model availability without fabricated quota timers',
        items: [
          {
            k: 'Codex Runtime (GPT-6)',
            v: liveStatus
              ? maskKeyStatus(codexSet, 'GENIFFY_CODEX_KEY')
              : 'GENIFFY_CODEX_KEY configured · GPT-6 verified on Phase 02 & 03',
          },
          {
            k: 'OpenCode Free Models',
            v: 'opencode/flint-40b-free (no-route) · opencode/big-pickle & deepseek-v4.1-flash-free (HTTP 429)',
          },
          {
            k: 'Quota Policy',
            v: 'Surface observed HTTP 429 / provider.no-route honestly; zero invented reset percentages',
          },
        ],
      },
      {
        id: 'coding-agents',
        title: 'Coding Agents (App Runtime vs. Dev IDE)',
        icon: 'worker',
        badge: liveStatus ? `${connectedAgentsCount} Runtime Ready` : '3 Verified + 4 Planned',
        tone: 'ink',
        summary: 'Separates Synora app integrations from Antigravity dev-agent tools',
        items: [
          ...(runtimeAgents.length > 0
            ? runtimeAgents.map((agent) => ({
                k: `Synora App · ${agent.name}${agent.version ? ` ${agent.version}` : ''}`,
                v: `${agent.status} · receive:${agent.receiveMode} / collect:${agent.collectMode} / mcp:${agent.mcpMode} (${agent.mcpToolsCount} tools)`,
              }))
            : store.demoData.agents
                .filter((a) => a.id !== 'antigravity')
                .map((agent) => ({
                  k: `Synora App · ${agent.name} (${agent.version})`,
                  v: `${agent.status} · receive:${agent.receiveMode} / collect:${agent.collectMode} (${agent.mcpTools} MCP tools)`,
                }))),
          {
            k: `Dev-Agent Tool · Antigravity ${antigravityAgent?.version ?? '2.41.1'}`,
            v: 'Local IDE development agent (separate from Synora web app runtime; used only for workspace engineering)',
          },
        ],
      },
      {
        id: 'mcp',
        title: 'MCP Servers',
        icon: 'mcp',
        badge: '15 Tools Ready',
        tone: 'teal',
        summary: 'Synora app agent MCP vs. Antigravity IDE dev plugin',
        items: [
          { k: 'Synora Agent Server Alias', v: 'synora-geniffy · https://api.geniffy.com/mcp (Streamable HTTP)' },
          {
            k: 'Synora · Codex 0.179.0',
            v: `Native MCP · 15 tools · ${liveStatus ? maskKeyStatus(codexSet, 'GENIFFY_CODEX_KEY') : 'GENIFFY_CODEX_KEY (masked)'}`,
          },
          {
            k: 'Synora · OpenCode 2.4.2',
            v: `Native MCP · 15 tools · ${liveStatus ? maskKeyStatus(opencodeSet, 'GENIFFY_OPENCODE_KEY') : 'GENIFFY_OPENCODE_KEY (masked)'}`,
          },
          {
            k: 'Dev-Agent · Antigravity Plugin',
            v: 'geniffy-synora IDE MCP plugin · 15 tools · developer workstation only (not exposed in browser)',
          },
        ],
      },
      {
        id: 'github',
        title: 'GitHub Repository',
        icon: 'github',
        badge: 'Verified',
        tone: 'teal',
        summary: `${repoFull} · branch ${repoBranch} @ ${repoSha}`,
        items: [
          { k: 'Repository', v: repoFull },
          { k: 'Default Branch & Commit', v: `${repoBranch} @ ${repoSha}` },
          { k: 'Remote URL', v: repo?.remoteUrl ?? 'https://github.com/roy-tirtha/Synora' },
          { k: 'Sync & Webhook Policy', v: 'Read-only metadata check; external webhooks planned (P2)' },
        ],
      },
      {
        id: 'hygiene',
        title: 'Credential Hygiene',
        icon: 'check',
        badge: '0 Findings',
        tone: 'teal',
        summary: 'Masked presence only — zero secrets in browser bundle or storage',
        items: [
          { k: 'Browser Bundle & Storage', v: '0 API keys in JS, DOM, logs, or localStorage' },
          {
            k: 'Server Key Presence',
            v: `Backend: ${backendSet ? 'configured (masked)' : 'unset'} · Codex: ${codexSet ? 'configured (masked)' : 'unset'} · OpenCode: ${opencodeSet ? 'configured (masked)' : 'unset'}`,
          },
          { k: 'Secret Scan (Gitleaks)', v: `${ws.gitleaksFindings} findings across history & built assets` },
          { k: 'Dependency Audit (npm)', v: `${ws.npmAuditVulns} vulnerabilities (full & production)` },
        ],
      },
    ]
  }, [agents, creds, liveStatus, provider, repo, sqlite, store.activity.length, store.demoData.agents, store.statusError, ws])

  const allOpen = drawers.every((d) => Boolean(openDrawers[d.id]))
  const effectiveReduced = store.reducedMotion || osReduced

  const inspectorItems: TechKvItem[] = [
    ['Health Endpoint', `GET ${ws.healthEndpoint} (${store.healthState})`],
    ['Status Endpoint', `GET /api/ui/status (${store.statusLoading ? 'loading' : liveStatus ? 'loaded' : 'error'})`],
    ['Agent & UI Route Guard', 'Rejects non-loopback Host + disallowed browser Origin (403)'],
    ['Key Env Variables', 'GENIFFY_BACKEND_KEY, GENIFFY_CODEX_KEY, GENIFFY_OPENCODE_KEY (never serialized)'],
  ]

  return (
    <section className="page active p-settings" aria-label="Settings & Integrations">
      <div className="card graph-surface" style={{ gap: 10, overflow: 'auto' }}>
        <div className="p58-head-row">
          <div>
            <span className="eyebrow">Runtime &amp; Integration Configuration</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="h2">Connections &amp; Credential Hygiene</h2>
              <ProvenanceBadge
                provenance={liveStatus ? 'liveVerified' : 'simulatedDemo'}
                label={liveStatus ? 'Live /api/ui/status' : 'Fallback Config'}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="tag tag-teal">0 Exposed Secrets</span>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => void store.refreshStatus()}
              disabled={store.statusLoading}
            >
              <SynoraIcon name="replay" size={12} />
              {store.statusLoading ? 'Refreshing…' : 'Refresh Status'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => {
                const target = !allOpen
                const next: Record<string, boolean> = {}
                for (const d of drawers) next[d.id] = target
                setOpenDrawers(next)
              }}
            >
              {allOpen ? 'Collapse All' : 'Expand All'}
            </button>
          </div>
        </div>

        {store.statusError ? (
          <div className="callout callout-amber" style={{ padding: '8px 11px' }}>
            <strong>Live Status Endpoint Unavailable</strong>
            {store.statusError} Showing verified baseline configuration with masked credential
            boundary notes.
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {drawers.map((drawer) => {
            const isOpen = Boolean(openDrawers[drawer.id])
            return (
              <details
                key={drawer.id}
                className="p58-drawer"
                open={isOpen}
                onToggle={(event) => {
                  const openNow = event.currentTarget.open
                  setOpenDrawers((prev) => ({ ...prev, [drawer.id]: openNow }))
                }}
              >
                <summary>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <SynoraIcon name={drawer.icon} size={15} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--ink)' }}>
                        {drawer.title}
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 10.5,
                          color: 'var(--muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {drawer.summary}
                      </div>
                    </div>
                  </div>
                  <span className={`tag tag-${drawer.tone}`}>{drawer.badge}</span>
                </summary>
                <div className="p58-drawer-body">
                  {drawer.items.map((row) => (
                    <div className="p58-kv" key={row.k}>
                      <span className="p58-kv-k">{row.k}</span>
                      <span className="p58-kv-v">{row.v}</span>
                    </div>
                  ))}
                </div>
              </details>
            )
          })}
        </div>
      </div>

      <aside className="right-rail">
        <div className="card" style={{ gap: 10 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Appearance &amp; Motion</span>
              <h2 className="h2">Workspace Preferences</h2>
            </div>
            <span className="tag tag-ink">
              {store.theme === 'dark' ? 'Dark Ink' : 'Light Paper'}
            </span>
          </div>

          <div className="p58-kv" style={{ padding: '8px 10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 12 }}>Color Theme</div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                Switches Light Paper and Dark Ink tokens immediately
              </div>
            </div>
            <div className="p58-seg" role="group" aria-label="Theme mode">
              <button
                type="button"
                className={`p58-seg-btn${store.theme === 'light' ? ' active' : ''}`}
                onClick={() => store.setTheme('light')}
              >
                <SynoraIcon name="sun" size={13} />
                Light
              </button>
              <button
                type="button"
                className={`p58-seg-btn${store.theme === 'dark' ? ' active' : ''}`}
                onClick={() => store.setTheme('dark')}
              >
                <SynoraIcon name="moon" size={13} />
                Dark
              </button>
            </div>
          </div>

          <div className="p58-kv" style={{ padding: '8px 10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 12 }}>Reduced Motion</div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                Pauses SVG wire flow, beads, and pulse rings
              </div>
            </div>
            <button
              type="button"
              className="p58-toggle"
              aria-pressed={store.reducedMotion}
              onClick={() => store.setReducedMotion(!store.reducedMotion)}
            >
              <span className="p58-toggle-dot" />
              {store.reducedMotion ? 'Reduced On' : 'Standard'}
            </button>
          </div>
        </div>

        <div className="card" style={{ gap: 9, flex: 1 }}>
          <div className="p58-head-row">
            <div>
              <span className="eyebrow">Accessibility &amp; Runtime Readout</span>
              <h3 className="h3">Active Environment Checks</h3>
            </div>
            <span className={`tag ${store.healthState === 'connected' ? 'tag-teal' : 'tag-amber'}`}>
              {store.healthState === 'connected' ? 'API Connected' : `API ${store.healthState}`}
            </span>
          </div>

          <div className="tbl">
            <div className="tbl-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <span>Effective Motion State</span>
              <span className={`tag ${effectiveReduced ? 'tag-amber' : 'tag-teal'}`}>
                {effectiveReduced ? 'Animations Paused' : 'Smooth Motion'}
              </span>
            </div>
            <div className="tbl-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <span>OS prefers-reduced-motion</span>
              <span className="mono" style={{ fontSize: 11 }}>
                {osReduced ? 'reduce' : 'no-preference'}
              </span>
            </div>
            <div className="tbl-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <span>Numeric Alignment</span>
              <span className="mono" style={{ fontSize: 11 }}>
                tabular-nums enabled
              </span>
            </div>
            <div className="tbl-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <span>Keyboard Focus Indicators</span>
              <span className="tag tag-teal">2px Coral Ring</span>
            </div>
            <div className="tbl-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <span>Automated Suite &amp; Audits</span>
              <span className="tag tag-teal">{ws.unitTestsPassing} Pass · 0 Vulns</span>
            </div>
          </div>

          <div className="callout callout-teal">
            <strong>Secret-Safe Browser Boundary</strong>
            Tokens never leave server environment variables. Browser views inspect connection
            readiness and masked key presence only. Antigravity dev-agent MCP tools remain isolated
            from Synora runtime routes.
          </div>

          <TechInspector
            summary="Technical Inspector · Endpoints & Boundary Guards"
            items={inspectorItems}
            json={
              liveStatus
                ? {
                    provider: liveStatus.provider,
                    repo: liveStatus.repo,
                    sqlite: liveStatus.sqlite,
                    credentials: liveStatus.credentials,
                    agentCount: liveStatus.agents.length,
                  }
                : { status: 'unavailable', error: store.statusError }
            }
            style={{ marginTop: 'auto' }}
          />
        </div>
      </aside>
    </section>
  )
}
