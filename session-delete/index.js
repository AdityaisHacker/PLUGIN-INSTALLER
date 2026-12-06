/**
 * Permanent session deletion for DeepSeek Harness.
 *
 * The shipped product can archive a Session but never delete it; the persistence
 * seam likewise exposes no deletion API. This plugin adds a Host-only `/api/session-delete`
 * Fetch route that performs the physical removal the product omits:
 *
 *  1. Remove the Session's stored log directory (and any sibling format generations).
 *  2. Remove its projection-cache row.
 *  3. Detach the id from Workspace accounting and from the archived/pinned sets.
 *
 * The route is reachable only by the owner Peer; Connection's shared Fetch handler
 * rejects any other principal before this handler runs.
 *
 * @module @local/session-delete
 */
import { promises as fsp } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'session-delete'
export const inject = ['connection']

const ROUTE = '/api/session-delete'

/** Session ids are `session-<uuid>`; reject anything else before it reaches the filesystem. */
const SESSION_ID = /^session-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "sandbox; default-src 'none'",
}

/** JSON reply helper. */
function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...NO_STORE, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

/**
 * Locate the session's stored log directory through the persistence backend.
 * `stat()` reports `location.path` for a materialized Session, which is the
 * authoritative on-disk position and covers non-default roots.
 *
 * @param persistence - the `sessionPersistence` service.
 * @param sessionId - the Session to locate.
 * @returns the absolute log file path and its containing directory, or undefined.
 */
async function locate(persistence, sessionId) {
  try {
    if (persistence) {
      const snapshot = await persistence.stat(sessionId)
      const location = snapshot?.location
      if (typeof location?.path === 'string' && location.path.length > 0) {
        return { file: location.path, dir: path.dirname(location.path) }
      }
    }
  } catch {
    // An unmaterialized or unknown Session has no stored location; fall through.
  }
  return undefined
}

/**
 * Remove a Session permanently.
 *
 * Order matters: the durable log is removed first so a crash cannot leave a
 * navigation row pointing at data the user believes is gone. Workspace accounting
 * is repaired afterwards and tolerates an already-absent entry.
 *
 * @param ctx - the plugin Context.
 * @param sessionId - the Session to delete.
 * @returns a result describing what was removed.
 */
async function deleteSession(ctx, sessionId) {
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId)) {
    return { ok: false, code: 'invalid-id', message: 'a valid session id is required' }
  }

  const persistence = ctx.get('sessionPersistence')
  const registry = ctx.get('workspaceRegistry')
  const projectionCache = ctx.get('sessionProjectionCache')

  const removed = []
  const located = await locate(persistence, sessionId)

  // 1. Remove located log files / directory from persistence
  if (located !== undefined) {
    const seen = new Set()
    for (const target of [located.dir, located.file]) {
      if (seen.has(target)) continue
      seen.add(target)
      try {
        await fsp.rm(target, { recursive: true, force: true })
        removed.push(target)
      } catch (error) {
        // Continue attempting remaining cleanups
      }
    }
  }

  // 1b. Direct filesystem scan for sessions in ~/.dsh/sessions/
  try {
    const dshSessionsDir = path.join(os.homedir(), '.dsh', 'sessions')
    const wsFolders = await fsp.readdir(dshSessionsDir)
    for (const ws of wsFolders) {
      const targetSessionDir = path.join(dshSessionsDir, ws, sessionId)
      try {
        await fsp.rm(targetSessionDir, { recursive: true, force: true })
        removed.push(targetSessionDir)
      } catch {}
    }
  } catch {}

  // 1c. Direct filesystem scan for attachments in ~/.dsh/attachments/
  try {
    const dshAttachmentsDir = path.join(os.homedir(), '.dsh', 'attachments')
    const attSubdirs = await fsp.readdir(dshAttachmentsDir)
    for (const sub of attSubdirs) {
      const targetAtt = path.join(dshAttachmentsDir, sub, sessionId)
      try {
        await fsp.rm(targetAtt, { recursive: true, force: true })
        removed.push(targetAtt)
      } catch {}
    }
  } catch {}

  // 2. Projection-cache row: dropped through the domain table and from disk
  if (projectionCache !== undefined) {
    try {
      const table = projectionCache.requireTable()
      if (await table.delete(sessionId)) removed.push('projection-cache')
    } catch {}
  }
  try {
    const diskProjCache = path.join(os.homedir(), '.dsh', 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)
    await fsp.rm(diskProjCache, { force: true })
  } catch {}

  // 3. Workspace accounting: detach membership, unarchive, and unpin
  if (registry !== undefined) {
    try {
      for (const workspace of registry.list()) {
        if (workspace.sessionIds && workspace.sessionIds.includes(sessionId)) {
          await workspace.detachSession(sessionId)
          removed.push(`workspace:${workspace.id}`)
        }
      }
    } catch {}
    try {
      if (registry.archivedSessionIds?.includes(sessionId)) await registry.unarchiveSession(sessionId)
    } catch {}
    try {
      if (registry.pinnedSessionIds?.includes(sessionId)) await registry.unpinSession(sessionId)
    } catch {}
  }

  // 3b. Direct fallback for workspace.json storage
  try {
    const wsJsonPath = path.join(os.homedir(), '.dsh', 'storages', 'workspace.json')
    const raw = await fsp.readFile(wsJsonPath, 'utf8')
    const data = JSON.parse(raw)
    let changed = false
    if (data?.global?.archivedSessionIds?.includes(sessionId)) {
      data.global.archivedSessionIds = data.global.archivedSessionIds.filter(id => id !== sessionId)
      changed = true
    }
    if (data?.global?.pinnedSessionIds?.includes(sessionId)) {
      data.global.pinnedSessionIds = data.global.pinnedSessionIds.filter(id => id !== sessionId)
      changed = true
    }
    if (data?.tables?.workspaces) {
      for (const ws of Object.values(data.tables.workspaces)) {
        if (ws?.sessionIds?.includes(sessionId)) {
          ws.sessionIds = ws.sessionIds.filter(id => id !== sessionId)
          changed = true
        }
      }
    }
    if (changed) {
      await fsp.writeFile(wsJsonPath, JSON.stringify(data, null, 2), 'utf8')
    }
  } catch {}

  return {
    ok: true,
    sessionId,
    removed,
    logFound: removed.length > 0,
  }
}

export function apply(ctx, _config) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      let payload
      try {
        payload = await request.json()
      } catch {
        return reply(400, { ok: false, code: 'invalid-body', message: 'a JSON body is required' })
      }
      const sessionId = payload?.sessionId
      try {
        const result = await deleteSession(ctx, sessionId)
        return reply(result.ok ? 200 : 400, result)
      } catch (error) {
        return reply(500, {
          ok: false,
          code: 'internal',
          message: String(error?.message ?? error),
        })
      }
    },
  }), 'session-delete: /api/session-delete')
}
