/**
 * One-click Custom System Prompt & Persona Switcher for DeepSeek Harness.
 *
 * Host side:
 *  - Persists active persona mode & customizable mode catalog in `~/.dsh/persona-switcher.json`.
 *  - Exposes owner-only Fetch routes under `/api/persona-switcher/*` for instant UI switching and editing.
 *  - Contributes a dynamic `systemPrompt.section` (`order: 10400`, `interpolate: false`) evaluated
 *    before every model step so switching modes updates behavior immediately without restarting.
 *
 * @module @local/persona-switcher
 */
import fs, { promises as fsp } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'persona-switcher'
export const inject = ['connection']

const BASE_ROUTE = '/api/persona-switcher'
const STORE_PATH = path.join(os.homedir(), '.dsh', 'persona-switcher.json')
const MAX_PROMPT_CHARS = 16000
const MAX_MODES = 20

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "sandbox; default-src 'none'",
}

const VALID_ICONS = new Set(['sparkles', 'cpu', 'layers', 'zap', 'shield', 'terminal'])

const DEFAULT_MODES = [
  {
    id: 'balanced',
    name: 'Default',
    shortDesc: 'Balanced stock coding & assistant mode',
    icon: 'sparkles',
    color: '#60a5fa',
    builtin: true,
    prompt: '',
  },
  {
    id: 'reverse-eng',
    name: 'Reverse Eng',
    shortDesc: 'Binary, ASAR, IPC, API & minified code reversing',
    icon: 'cpu',
    color: '#c084fc',
    builtin: true,
    prompt: `Operate in EXPERT REVERSE ENGINEERING MODE:
1. Inspect artifacts first: extract/read packed archives (asar, zip, bundles), minified JS, configs, manifests, binary strings, IPC channels, HTTP routes, storage schemas, and runtime hooks before forming hypotheses.
2. Trace real execution paths: map entry points, symbol/export tables, callers, state machines, and protocol payloads rather than guessing from names.
3. Verify every claim against observed bytes, exact file paths, symbol names, or live runtime checks. Flag anything inferred clearly.
4. Keep findings surgical and structured: Architecture -> Entry/Hooks -> Data Flow -> Exact Files/Symbols -> Verification.`,
  },
  {
    id: 'fullstack',
    name: 'Full-Stack',
    shortDesc: 'End-to-end UI, API, state & production polish',
    icon: 'layers',
    color: '#34d399',
    builtin: true,
    prompt: `Operate in SENIOR FULL-STACK ARCHITECT MODE:
1. Think end-to-end across UI/UX (accessible, responsive, cohesive dark/theme tokens, clean states), Backend APIs (validation, error codes, auth boundaries, atomic persistence), and Data Flow.
2. Reuse existing repository patterns, CSS tokens, utilities, and conventions before adding new dependencies or abstractions.
3. Handle edge cases explicitly (empty/loading/error states, race conditions, sanitization, clean cleanup/disposal).
4. Keep code modular, readable, and verify both runtime behavior and integration end-to-end.`,
  },
  {
    id: 'bug-fixer',
    name: 'Bug Fixer',
    shortDesc: 'Rapid root-cause triage & minimal surgical fix',
    icon: 'zap',
    color: '#fb923c',
    builtin: true,
    prompt: `Operate in FAST BUG FIXER MODE:
1. Zero fluff, maximum speed and accuracy: skip long preambles and jump straight to inspecting the failing code path, error trace, and repro condition.
2. Isolate the exact root cause before editing (do not apply speculative band-aids or unrelated refactors).
3. Apply the smallest, cleanest surgical fix directly at the cause while keeping surrounding code and comments intact.
4. Immediately verify the fix against the failure condition and report: Root Cause -> Exact Fix -> Verification Result.`,
  },
]

function cloneDefaultModes() {
  return DEFAULT_MODES.map((m) => ({ ...m }))
}

function sanitizeColor(color) {
  return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())
    ? color.trim()
    : '#60a5fa'
}

function sanitizeMode(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null
  const id = typeof raw.id === 'string'
    ? raw.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32)
    : ''
  const modeName = typeof raw.name === 'string' ? raw.name.trim().slice(0, 28) : ''
  if (!id || !modeName) return null
  return {
    id,
    name: modeName,
    shortDesc: typeof raw.shortDesc === 'string' ? raw.shortDesc.trim().slice(0, 90) : '',
    icon: VALID_ICONS.has(raw.icon) ? raw.icon : (['sparkles', 'cpu', 'layers', 'zap'][fallbackIdx % 4]),
    color: sanitizeColor(raw.color),
    builtin: raw.builtin === true,
    prompt: typeof raw.prompt === 'string' ? raw.prompt.slice(0, MAX_PROMPT_CHARS) : '',
  }
}

function normalizeState(raw) {
  let modes = []
  const seen = new Set()
  if (Array.isArray(raw?.modes)) {
    for (let i = 0; i < raw.modes.length && modes.length < MAX_MODES; i++) {
      const m = sanitizeMode(raw.modes[i], i)
      if (m && !seen.has(m.id)) {
        seen.add(m.id)
        modes.push(m)
      }
    }
  }
  if (modes.length === 0) modes = cloneDefaultModes()

  const requestedId = typeof raw?.activeId === 'string' ? raw.activeId.trim() : ''
  const activeId = modes.some((m) => m.id === requestedId) ? requestedId : modes[0].id
  return { activeId, modes }
}

function loadStateSync() {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8')
    return normalizeState(JSON.parse(raw))
  } catch {
    return { activeId: DEFAULT_MODES[0].id, modes: cloneDefaultModes() }
  }
}

let state = loadStateSync()

async function persistState(next) {
  const dir = path.dirname(STORE_PATH)
  await fsp.mkdir(dir, { recursive: true })
  const tmp = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`
  await fsp.writeFile(tmp, JSON.stringify(next, null, 2) + '\n', 'utf8')
  await fsp.rename(tmp, STORE_PATH)
}

function getActiveMode() {
  return state.modes.find((m) => m.id === state.activeId) ?? state.modes[0]
}

function renderActivePersonaPrompt() {
  const mode = getActiveMode()
  if (!mode || typeof mode.prompt !== 'string' || mode.prompt.trim().length === 0) {
    return ''
  }
  return `[ACTIVE PERSONA MODE: ${mode.name}]\n${mode.prompt.trim()}`
}

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...NO_STORE, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function snapshotPayload() {
  return {
    ok: true,
    activeId: state.activeId,
    modes: state.modes,
  }
}

export function apply(ctx, _config) {
  // Reload from disk in case plugin reloads via HMR
  state = loadStateSync()

  const emitPromptChange = () => {
    try {
      ctx.emit('system-prompt/change')
    } catch {}
  }

  // 1. Register HTTP API endpoints for instant client switching & persistence
  if (ctx.connection?.fetch?.register) {
    ctx.effect(() => ctx.connection.fetch.register({
      path: `${BASE_ROUTE}/state`,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => reply(200, snapshotPayload()),
    }), 'persona-switcher: /state')

    ctx.effect(() => ctx.connection.fetch.register({
      path: `${BASE_ROUTE}/select`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let body
        try { body = await request.json() } catch {
          return reply(400, { ok: false, message: 'Invalid JSON body' })
        }
        const id = typeof body?.id === 'string' ? body.id.trim() : ''
        const found = state.modes.find((m) => m.id === id)
        if (!found) {
          return reply(404, { ok: false, message: `Unknown persona mode "${id}"` })
        }
        state = { ...state, activeId: found.id }
        await persistState(state)
        emitPromptChange()
        return reply(200, snapshotPayload())
      },
    }), 'persona-switcher: /select')

    ctx.effect(() => ctx.connection.fetch.register({
      path: `${BASE_ROUTE}/modes`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let body
        try { body = await request.json() } catch {
          return reply(400, { ok: false, message: 'Invalid JSON body' })
        }
        const next = normalizeState({
          modes: body?.modes,
          activeId: typeof body?.activeId === 'string' ? body.activeId : state.activeId,
        })
        state = next
        await persistState(state)
        emitPromptChange()
        return reply(200, snapshotPayload())
      },
    }), 'persona-switcher: /modes')

    ctx.effect(() => ctx.connection.fetch.register({
      path: `${BASE_ROUTE}/reset`,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async () => {
        state = { activeId: DEFAULT_MODES[0].id, modes: cloneDefaultModes() }
        await persistState(state)
        emitPromptChange()
        return reply(200, snapshotPayload())
      },
    }), 'persona-switcher: /reset')
  }

  // 2. Dynamic System Prompt Injection (evaluated on every step by SystemPrompt.assemble)
  ctx.inject(['systemPrompt'], (promptCtx) => {
    promptCtx.effect(() => promptCtx.systemPrompt.section({
      name: 'persona-switcher:active-mode',
      order: 10400,
      interpolate: false,
      text: () => renderActivePersonaPrompt(),
    }), 'persona-switcher: prompt-section')
  })
}
