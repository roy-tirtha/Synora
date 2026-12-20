import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { HandoffActivity, HandoffAgent, HandoffHistory, HandoffNote, HandoffReceipt, HandoffState } from '@synora/contracts'
import type { GeniffyClient } from './geniffy.ts'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}

export function fields(value: unknown, names: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    Object.keys(value).length !== names.length || !names.every(k => Object.hasOwn(value, k))) {
    throw new ApiError(400, 'invalid-input')
  }
  return value as Record<string, unknown>
}

export function string(value: unknown, max = 2000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ApiError(400, 'invalid-input')
  return value
}

export function sourceId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new ApiError(400, 'invalid-source-id')
  return value
}

function list(value: unknown) {
  if (!Array.isArray(value) || value.length > 30) throw new ApiError(400, 'invalid-input')
  return value.map(v => string(v))
}

function note(value: unknown): HandoffNote {
  const n = fields(value, ['schema', 'from', 'to', 'model', 'task', 'context', 'verifiedSolutions', 'failedAttempts', 'continuation'])
  if (n.schema !== 'synora.handoff.v1' || !agent(n.from) || !agent(n.to) || n.from === n.to) throw new ApiError(400, 'invalid-handoff')
  const continuation = list(n.continuation)
  if (!continuation.length) throw new ApiError(400, 'missing-continuation')
  return {
    schema: n.schema, from: n.from, to: n.to, model: string(n.model, 128), task: string(n.task, 256),
    context: string(n.context), verifiedSolutions: list(n.verifiedSolutions), failedAttempts: list(n.failedAttempts), continuation
  }
}
function agent(value: unknown): value is HandoffAgent {
  return value === 'codex' || value === 'opencode'
}

type Reader = Pick<GeniffyClient, 'fetchSource'>
type Entry = HandoffActivity & { digest: string }

const allowedPreviousStates: Record<HandoffState, HandoffState[]> = {
  pending: [], retrieved: ['pending'], acknowledged: ['retrieved'],
  completed: ['acknowledged'], failed: ['pending', 'retrieved', 'acknowledged']
}
const projection = 'sequence,handoffId,state,agent,recipient,model,task,sourceId,occurredAt'

export class Handoffs {
  readonly db: DatabaseSync
  private readonly reader: () => Promise<Reader>
  constructor(path: string, reader: () => Promise<Reader>) {
    this.reader = reader
    this.db = new DatabaseSync(path)
    this.db.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS events (
      sequence INTEGER PRIMARY KEY, handoffId TEXT NOT NULL, state TEXT NOT NULL, agent TEXT NOT NULL,
      model TEXT NOT NULL, task TEXT NOT NULL, sourceId TEXT NOT NULL, occurredAt TEXT NOT NULL,
      recipient TEXT NOT NULL, digest TEXT NOT NULL, UNIQUE(handoffId,state)) STRICT;`)
  }
  private async source(id: string) {
    const { provider } = await (await this.reader()).fetchSource(id)
    if (provider.id !== id || provider.next !== null) throw new ApiError(422, 'invalid-source')
    try {
      return {
        value: JSON.parse(provider.text) as unknown,
        digest: createHash('sha256').update(provider.text).digest('hex')
      }
    } catch { throw new ApiError(422, 'invalid-source-json') }
  }
  private first(id: string) {
    const row = this.db.prepare("SELECT * FROM events WHERE handoffId=? AND state='pending'").get(id)
    if (!row) throw new ApiError(404, 'handoff-not-found')
    return row as unknown as Entry
  }
  private recipient(id: string, actor: HandoffAgent) {
    const first = this.first(id)
    if (first.recipient !== actor) throw new ApiError(403, 'wrong-recipient')
    return first
  }
  private append(row: Omit<Entry, 'sequence' | 'occurredAt'>) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const previous = this.db.prepare('SELECT * FROM events WHERE handoffId=? AND state=?').get(row.handoffId, row.state)
      if (previous && (previous.digest !== row.digest || previous.sourceId !== row.sourceId || previous.model !== row.model)) {
        throw new ApiError(409, 'conflicting-replay')
      }
      if (!previous) {
        const last = this.db.prepare('SELECT state FROM events WHERE handoffId=? ORDER BY sequence DESC LIMIT 1').get(row.handoffId)
        if (last && !allowedPreviousStates[row.state].includes(last.state as HandoffState)) throw new ApiError(409, 'invalid-transition')
        this.db.prepare(`INSERT INTO events(handoffId,state,agent,model,task,sourceId,occurredAt,recipient,digest)
          VALUES(?,?,?,?,?,?,?,?,?)`).run(row.handoffId, row.state, row.agent, row.model, row.task, row.sourceId, new Date().toISOString(), row.recipient, row.digest)
      }
      const event = this.db.prepare('SELECT ' + projection + ' FROM events WHERE handoffId=? AND state=?').get(row.handoffId, row.state)
      this.db.exec('COMMIT')
      return event as unknown as HandoffActivity
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  async create(actor: HandoffAgent, id: string) {
    const { value, digest } = await this.source(id)
    const n = note(value)
    if (n.from !== actor) throw new ApiError(403, 'wrong-sender')
    const event = this.append({
      handoffId: id, sourceId: id, state: 'pending', agent: actor,
      model: n.model, task: n.task, recipient: n.to, digest
    })
    return { event }
  }
  async retrieve(actor: HandoffAgent, id: string, model: string) {
    const first = this.recipient(id, actor)
    const { value, digest } = await this.source(id)
    if (digest !== first.digest) throw new ApiError(409, 'source-changed')
    const context = note(value)
    return { context, event: this.append({ ...first, state: 'retrieved', agent: actor, model }) }
  }
  async transition(actor: HandoffAgent, id: string, state: HandoffReceipt['state'], ref: string) {
    const first = this.recipient(id, actor)
    const { value, digest } = await this.source(ref)
    const r = fields(value, ['schema', 'handoffId', 'state', 'agent', 'model', 'detail'])
    if (r.schema !== 'synora.receipt.v1' || r.handoffId !== id || r.state !== state || r.agent !== actor) throw new ApiError(422, 'receipt-mismatch')
    string(r.detail)
    return { event: this.append({ ...first, state, sourceId: ref, digest, agent: actor, model: string(r.model, 128) }) }
  }
  history(after: number, id?: string): HandoffHistory {
    const rows = this.db.prepare('SELECT ' + projection + ' FROM events WHERE sequence>? ' + (id ? 'AND handoffId=? ' : '') + 'ORDER BY sequence LIMIT 101')
      .all(after, ...(id ? [id] : [])) as unknown as HandoffActivity[]
    const events = rows.slice(0, 100)
    return { events, nextAfter: rows.length > 100 ? events[99]!.sequence : null }
  }
}
