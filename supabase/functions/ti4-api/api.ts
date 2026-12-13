// The old Railway REST API (server/server.js, removed Dec 5 2026), rebuilt as
// one Supabase Edge Function. Same paths, same request bodies, same response
// shapes, so existing controller apps only need a new base URL.
//
// This file has no Deno or Supabase imports: index.ts wires in the database
// and Realtime, and the tests pass in fakes. Differences from the old server:
// - Rooms always live in Supabase (the old in-memory "legacy" rooms are gone).
// - /api/button needs a table code so it knows which Realtime channel to
//   publish on (body tableCode, ?table=, X-Table-Code header, or the table
//   saved with /api/register-controller).
// - The WebSocket endpoints (/ws, /hardware-ws) are not available; the site
//   now listens on Supabase Realtime instead.

export type Json = Record<string, unknown>;

export interface RoomRow {
  id: string;
  code: string;
  status?: string | null;
  max_players?: number | null;
  created_at?: string | null;
}

export interface PlayerRow {
  id: string;
  name: string | null;
  faction?: string | null;
  color?: string | null;
  is_ready?: boolean | null;
  is_host?: boolean | null;
}

export interface BindingRow {
  controller_id: string;
  table_code: string | null;
  player_bindings: Record<string, string | null>;
  updated_at?: string | null;
}

export interface ApiDeps {
  /** Non-null when the function can't reach the database (missing env). */
  configError: string | null;
  supabaseUrlHost: string | null;
  diagnosticsToken: string | null;
  now: () => number;
  findRoomByCode(code: string): Promise<RoomRow | null>;
  listOpenRooms(sinceIso: string): Promise<RoomRow[]>;
  createRoom(code: string): Promise<RoomRow>;
  listPlayers(roomId: string): Promise<PlayerRow[]>;
  insertPlayer(row: PlayerRow & { room_id: string }): Promise<void>;
  /** Returns how many rows changed. */
  updatePlayer(roomId: string, playerId: string, patch: Json): Promise<number>;
  loadState(roomId: string): Promise<Json | null>;
  saveState(roomId: string, state: Json): Promise<void>;
  getBinding(controllerId: string): Promise<BindingRow | null>;
  saveBinding(row: BindingRow): Promise<void>;
  listBindings(): Promise<BindingRow[]>;
  /** Publish to Supabase Realtime broadcast. Returns the HTTP status. */
  broadcast(topic: string, event: string, payload: Json): Promise<number>;
}

export const CONTROLLER_TOPIC_PREFIX = 'ti4-controllers:';
export const CONTROLLER_EVENT = 'button';
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FUNCTION_NAME = 'ti4-api';

class HttpError extends Error {
  constructor(public status: number, public body: Json) {
    super(String(body.error ?? 'error'));
  }
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-table-code, x-diagnostics-token, x-request-id',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

// ---------------------------------------------------------------------------
// Game-state helpers (ported unchanged from server.js)
// ---------------------------------------------------------------------------

type Player = Json & { id?: unknown; name?: unknown; hasPassed?: unknown; strategyCard?: unknown };
type State = Json & {
  players: Player[];
  currentPhase?: unknown;
  currentPlayerIndex?: unknown;
  turnOrder?: unknown;
  speakerPlayerId?: unknown;
  activePlayerId?: unknown;
  currentTurnStartTime?: unknown;
  currentRound?: unknown;
  turns?: unknown;
};

export function generateRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ROOM_CODE_CHARS[Math.floor(random() * ROOM_CODE_CHARS.length)];
  return code;
}

export function normalizeTableCode(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32);
}

export function createMinimalGameStateFromPlayers(players: PlayerRow[]): State {
  // The host row is the person running the tracker, not a seat at the table.
  // The site never gives it a seat, so neither do we (an 8-player game would
  // otherwise get 9 players and stall at the strategy phase).
  const normalized = (players || [])
    .filter((p) => !p?.is_host)
    .map((p) => ({
      id: p?.id ?? null,
      name: p?.name ?? null,
      faction: p?.faction ?? '',
      color: p?.color ?? '',
      isReady: Boolean(p?.is_ready),
      isHost: Boolean(p?.is_host),
      hasPassed: false,
    }))
    .filter((p) => typeof p.id === 'string' && p.id);
  return {
    players: normalized,
    currentPhase: 'Lobby',
    currentPlayerIndex: 0,
    speakerPlayerId: null,
    activePlayerId: normalized.length > 0 ? normalized[0].id : null,
    currentTurnStartTime: null,
    turnOrder: [],
  };
}

function turnOrderOf(state: State): string[] | null {
  return state.currentPhase === 'Action' && Array.isArray(state.turnOrder) && state.turnOrder.length > 0
    ? (state.turnOrder as string[])
    : null;
}

function currentIndex(state: State): number {
  return typeof state.currentPlayerIndex === 'number' ? state.currentPlayerIndex : 0;
}

export function resolveActivePlayerId(state: State): string | undefined {
  const order = turnOrderOf(state);
  if (order) return order[currentIndex(state)];
  const p = state.players?.[currentIndex(state)];
  return typeof p?.id === 'string' ? p.id : undefined;
}

export function findPlayerByIdOrName(state: State, key: unknown): Player | null {
  if (!state || !Array.isArray(state.players)) return null;
  const raw = String(key ?? '').trim();
  if (!raw) return null;
  return state.players.find((p) => p?.id === raw) || state.players.find((p) => p?.name === raw) || null;
}

export function parseOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y'].includes(v)) return true;
    if (['false', '0', 'no', 'n'].includes(v)) return false;
  }
  return undefined;
}

export function applyEndOfTurnTiming(state: State, playerId: string, now: number): void {
  if (!Array.isArray(state.turns)) state.turns = [];
  if (typeof state.currentRound !== 'number') state.currentRound = 1;
  if (typeof state.currentPhase !== 'string') state.currentPhase = 'Action';

  const start = typeof state.currentTurnStartTime === 'number' ? state.currentTurnStartTime : null;
  if (!start) return;

  const durationMs = Math.max(0, now - start);
  const player = state.players.find((p) => p && typeof p === 'object' && p.id === playerId) as Json | undefined;
  if (player) {
    if (typeof player.totalTurns !== 'number') player.totalTurns = 0;
    if (typeof player.totalTimeMs !== 'number') player.totalTimeMs = 0;
    const byPhase = (player.timeByPhase && typeof player.timeByPhase === 'object' ? player.timeByPhase : {}) as Record<string, number>;
    for (const k of ['Strategy', 'Action', 'Status', 'Agenda']) if (typeof byPhase[k] !== 'number') byPhase[k] = 0;
    player.timeByPhase = byPhase;
    player.totalTurns = (player.totalTurns as number) + 1;
    player.totalTimeMs = (player.totalTimeMs as number) + durationMs;
    const phase = String(state.currentPhase || 'Action');
    if (phase in byPhase) byPhase[phase] += durationMs;
  }

  (state.turns as Json[]).push({
    id: `turn_${now}_${Math.random()}`,
    playerId,
    roundNumber: state.currentRound,
    phase: state.currentPhase,
    startTime: start,
    endTime: now,
    durationMs,
  });
}

export function advanceToNextPlayerIndex(state: State): number {
  const order = turnOrderOf(state);
  const idx = currentIndex(state);
  if (order) {
    let next = (idx + 1) % order.length;
    for (let attempts = 0; attempts < order.length; attempts++) {
      const p = state.players.find((pl) => pl.id === order[next]);
      if (p && !p.hasPassed) return next;
      next = (next + 1) % order.length;
    }
    return idx; // everyone has passed
  }
  if (!Array.isArray(state.players) || state.players.length === 0) return 0;
  return (idx + 1) % state.players.length;
}

function normalizeIndex(value: unknown, length: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  if (!Number.isFinite(length) || length <= 0) return 0;
  return ((n % length) + length) % length;
}

export function pickBestCurrentPlayerIndex(state: State): number {
  if (!Array.isArray(state.players) || state.players.length === 0) return 0;
  const order = turnOrderOf(state);
  if (order) {
    const bounded = normalizeIndex(state.currentPlayerIndex, order.length);
    const cur = state.players.find((p) => p?.id === order[bounded]);
    if (cur && !cur.hasPassed) return bounded;
    for (let i = 0; i < order.length; i++) {
      const p = state.players.find((pl) => pl?.id === order[i]);
      if (p && !p.hasPassed) return i;
    }
    return bounded;
  }
  const bounded = normalizeIndex(state.currentPlayerIndex, state.players.length);
  const cur = state.players[bounded];
  if (cur && !cur.hasPassed) return bounded;
  for (let i = 0; i < state.players.length; i++) if (!state.players[i]?.hasPassed) return i;
  return bounded;
}

/** Drop host entries (isHost: true) from a state's players and turn order. Returns true if any were removed. */
export function removeHostSeats(state: State): boolean {
  if (!Array.isArray(state.players)) return false;
  const hostIds = new Set(state.players.filter((p) => p?.isHost === true).map((p) => p.id));
  if (hostIds.size === 0) return false;
  state.players = state.players.filter((p) => !hostIds.has(p.id));
  if (Array.isArray(state.turnOrder)) state.turnOrder = (state.turnOrder as unknown[]).filter((id) => !hostIds.has(id));
  if (hostIds.has(state.speakerPlayerId)) state.speakerPlayerId = null;
  state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state) ?? null;
  return true;
}

const passSummary = (state: State) =>
  state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) }));

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

/** Strip the Supabase prefix (/functions/v1/ti4-api or /ti4-api) and any trailing slash. */
export function routePath(pathname: string): string {
  let p = pathname;
  const marker = `/${FUNCTION_NAME}`;
  const at = p.indexOf(marker);
  if (at !== -1 && (p.length === at + marker.length || p[at + marker.length] === '/')) {
    p = p.slice(at + marker.length);
  }
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

export function createApi(deps: ApiDeps) {
  // Mark every write as ours. The host ignores Realtime echoes stamped with its
  // own tab id, so without this an API change made on top of a host-stamped
  // state would be ignored by the host (see src/lib/gameStateSync.ts).
  const saveState = (roomId: string, state: Json) =>
    deps.saveState(roomId, { ...state, _sync: { client: 'ti4-api', seq: deps.now() } });

  function requireDb() {
    if (deps.configError) {
      throw new HttpError(501, {
        success: false,
        error: 'Supabase admin not configured on server',
        configError: deps.configError,
      });
    }
  }

  async function ensureState(roomId: string): Promise<State> {
    const existing = await deps.loadState(roomId);
    if (existing && typeof existing === 'object') {
      const loaded = existing as State;
      // Older seeds gave the host a seat; take it away before anyone acts on it.
      if (removeHostSeats(loaded)) await saveState(roomId, loaded);
      return loaded;
    }
    const state = createMinimalGameStateFromPlayers(await deps.listPlayers(roomId));
    await saveState(roomId, state);
    return state;
  }

  /** Same as server.js getRoomActionContext for Supabase rooms. */
  async function roomContext(rawCode: string) {
    requireDb();
    const roomCode = rawCode.toUpperCase();
    const room = await deps.findRoomByCode(roomCode);
    if (!room) throw new HttpError(404, { success: false, error: 'Room not found' });
    let state: State;
    try {
      state = await ensureState(room.id);
    } catch (e) {
      throw new HttpError(400, { success: false, error: (e as Error).message || 'Game state not initialized for this room' });
    }
    if (!Array.isArray(state.players)) {
      throw new HttpError(400, { success: false, error: 'Game state players not initialized for this room' });
    }
    return { roomCode, roomId: room.id, state };
  }

  async function save(roomId: string, state: State) {
    try {
      await saveState(roomId, state);
    } catch (e) {
      throw new HttpError(500, { success: false, error: (e as Error).message || 'Failed to update game state' });
    }
  }

  function requirePlayer(state: State, playerId: unknown, msg = 'playerId not found in game state'): Player {
    if (!playerId || typeof playerId !== 'string') {
      throw new HttpError(400, { success: false, error: 'playerId must be provided' });
    }
    const player = findPlayerByIdOrName(state, playerId);
    if (!player) throw new HttpError(400, { success: false, error: msg });
    return player;
  }

  function requireActive(state: State, player: Player, verb: string) {
    const active = resolveActivePlayerId(state);
    if (!active) throw new HttpError(400, { success: false, error: 'Unable to resolve active player' });
    if (player.id !== active) throw new HttpError(400, { success: false, error: `Only the active player can ${verb}` });
  }

  function requireDiagnostics(req: Request) {
    const token = (deps.diagnosticsToken || '').trim();
    if (!token) {
      throw new HttpError(403, {
        ok: false,
        error: 'Diagnostics token not configured',
        hint: 'Set the DIAGNOSTICS_TOKEN secret on the ti4-api function and pass it as the x-diagnostics-token header.',
      });
    }
    if ((req.headers.get('x-diagnostics-token') || '').trim() !== token) {
      throw new HttpError(403, { ok: false, error: 'Forbidden' });
    }
  }

  function roomSummary(room: RoomRow) {
    const t = room.created_at ? Date.parse(room.created_at) : deps.now();
    return { code: room.code, source: 'supabase', roomId: room.id, registeredAt: t, lastSeenAt: deps.now() };
  }

  async function lookupRoomResponse(rawCode: string): Promise<Response> {
    const roomCode = rawCode.toUpperCase();
    if (!deps.configError) {
      const room = await deps.findRoomByCode(roomCode);
      if (room) {
        return json(200, {
          code: roomCode,
          players: [],
          gameState: null,
          registered: true,
          source: 'supabase',
          roomId: room.id,
          status: room.status || null,
        });
      }
    }
    return json(404, { error: 'Room not found', roomCode });
  }

  type Handler = (req: Request, body: Json, params: string[], url: URL) => Promise<Response>;
  const routes: Array<[string, RegExp, Handler]> = [];
  const get = (re: RegExp, h: Handler) => routes.push(['GET', re, h]);
  const post = (re: RegExp, h: Handler) => routes.push(['POST', re, h]);
  const ROOM = '([A-Za-z0-9]+)';

  get(/^\/$/, async () =>
    json(200, {
      status: 'ok',
      service: 'Twilight Tracker API',
      version: '2.0.0',
      endpoints: { health: '/health', rooms: '/api/rooms/*', hardware: '/api/button, /api/register-controller' },
    }));

  get(/^\/health$/, async () => json(200, { status: 'ok', timestamp: deps.now() }));

  // ---- Rooms -------------------------------------------------------------

  post(/^\/api\/rooms\/create$/, async () => {
    requireDb();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      if (await deps.findRoomByCode(code)) continue;
      const room = await deps.createRoom(code);
      return json(200, { roomCode: room.code, roomId: room.id });
    }
    throw new HttpError(500, { error: 'Could not allocate a room code' });
  });

  post(/^\/api\/rooms\/join$/, async (_req, body) => {
    const code = String(body.roomCode ?? '').trim().toUpperCase();
    const name = String(body.playerName ?? '').trim();
    if (!code || code.length !== 6) return json(400, { error: 'roomCode must be a 6-character code' });
    if (!name) return json(400, { error: 'playerName must be provided' });
    requireDb();

    const room = await deps.findRoomByCode(code);
    if (!room) {
      return json(404, { error: 'Room not found', roomCode: code, kind: 'supabase', registered: false, supabaseUrlHost: deps.supabaseUrlHost });
    }
    const players = await deps.listPlayers(room.id);
    const existing = players.find((p) => p?.name === name);
    if (existing) return json(200, { success: true, kind: 'supabase', playerId: existing.id, roomId: room.id });

    const maxPlayers = typeof room.max_players === 'number' ? room.max_players : 8;
    if (players.filter((p) => !p?.is_host).length >= maxPlayers) {
      return json(400, { error: 'Room is full', kind: 'supabase', roomId: room.id });
    }
    const id = crypto.randomUUID();
    await deps.insertPlayer({ id, room_id: room.id, name, is_host: false, is_ready: false, faction: '', color: '' });
    return json(200, { success: true, kind: 'supabase', playerId: id, roomId: room.id });
  });

  post(/^\/api\/rooms\/register$/, async (_req, body) => {
    const raw = body.roomCode ?? body.code;
    if (!raw || typeof raw !== 'string') return json(400, { error: 'roomCode must be provided' });
    const code = raw.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return json(400, { error: 'roomCode must be a 6-character alphanumeric code' });
    const room = deps.configError ? null : await deps.findRoomByCode(code);
    const now = deps.now();
    return json(200, {
      ok: true,
      room: {
        code,
        source: typeof body.source === 'string' && body.source ? body.source : 'supabase',
        roomId: room?.id ?? (typeof body.roomId === 'string' && body.roomId ? body.roomId : null),
        registeredAt: now,
        lastSeenAt: now,
      },
    });
  });

  get(/^\/api\/rooms$/, async (_req, _body, _p, url) => {
    const raw = url.searchParams.get('roomcode') || url.searchParams.get('roomCode') || url.searchParams.get('code');
    if (raw) return lookupRoomResponse(raw);
    requireDb();
    const since = new Date(deps.now() - 24 * 60 * 60 * 1000).toISOString();
    const list = (await deps.listOpenRooms(since)).map(roomSummary).sort((a, b) => a.code.localeCompare(b.code));
    return json(200, { rooms: list, count: list.length });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/state/init$`), async (_req, _body, [rawCode]) => {
    requireDb();
    const roomCode = rawCode.toUpperCase();
    const room = await deps.findRoomByCode(roomCode);
    if (!room) return json(404, { success: false, error: 'Room not found' });
    const existing = await deps.loadState(room.id);
    if (existing && typeof existing === 'object') {
      return json(200, { success: true, kind: 'supabase', roomCode, roomId: room.id, initialized: false });
    }
    const state = createMinimalGameStateFromPlayers(await deps.listPlayers(room.id));
    await save(room.id, state);
    return json(200, { success: true, kind: 'supabase', roomCode, roomId: room.id, initialized: true });
  });

  get(new RegExp(`^/api/rooms/${ROOM}/players$`), async (_req, _body, [code]) => {
    const { roomCode, state } = await roomContext(code);
    const players = state.players.map((p) => ({
      id: p?.id ?? null,
      name: p?.name ?? null,
      faction: p?.faction ?? null,
      color: p?.color ?? null,
      isReady: typeof p?.isReady === 'boolean' ? p.isReady : typeof p?.is_ready === 'boolean' ? p.is_ready : null,
      isHost: typeof p?.isHost === 'boolean' ? p.isHost : typeof p?.is_host === 'boolean' ? p.is_host : null,
      hasPassed: Boolean(p?.hasPassed),
      strategyCard: typeof p?.strategyCard === 'string' ? p.strategyCard : null,
    }));
    return json(200, {
      success: true,
      roomCode,
      kind: 'supabase',
      players,
      activePlayerId: resolveActivePlayerId(state) || null,
      speakerPlayerId: state.speakerPlayerId ?? null,
    });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/state/update$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const ignoreMissing = parseOptionalBoolean(body.ignoreMissingPlayers) ?? false;
    const clearTurnTimer = parseOptionalBoolean(body.clearTurnTimer) ?? false;
    const patches = body.players;
    if (patches !== undefined && !Array.isArray(patches)) {
      return json(400, { success: false, error: 'players must be an array when provided' });
    }
    const missing: string[] = [];
    const updated: Json[] = [];
    for (const entry of (patches as Json[] | undefined) ?? []) {
      const key = (typeof entry?.playerId === 'string' && entry.playerId.trim()) ||
        (typeof entry?.playerName === 'string' && entry.playerName.trim()) || '';
      if (!key) return json(400, { success: false, error: 'Each players[] entry must include playerId or playerName' });
      const player = findPlayerByIdOrName(state, key);
      if (!player) {
        missing.push(key);
        continue;
      }
      const passVal = parseOptionalBoolean(entry.hasPassed);
      if (passVal !== undefined) player.hasPassed = passVal;
      if ('strategyCard' in entry) {
        const raw = entry.strategyCard;
        if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) delete player.strategyCard;
        else if (typeof raw === 'string') player.strategyCard = raw.trim();
        else return json(400, { success: false, error: 'strategyCard must be a string or null' });
      }
      updated.push({ id: player.id ?? null, name: player.name ?? null });
    }
    if (missing.length > 0 && !ignoreMissing) {
      return json(400, {
        success: false,
        error: 'One or more players not found in game state',
        missing,
        hint: 'Use GET /api/rooms/:roomCode/players to list current in-game player ids/names.',
      });
    }
    const speakerKey = (typeof body.speakerPlayerId === 'string' && body.speakerPlayerId.trim()) ||
      (typeof body.speakerPlayerName === 'string' && body.speakerPlayerName.trim()) ||
      (typeof body.speaker === 'string' && body.speaker.trim()) || '';
    if (speakerKey) {
      const sp = findPlayerByIdOrName(state, speakerKey);
      if (!sp) return json(400, { success: false, error: 'speaker player not found in game state', speaker: speakerKey });
      state.speakerPlayerId = sp.id;
    }
    if (clearTurnTimer) state.currentTurnStartTime = null;
    state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
    state.activePlayerId = resolveActivePlayerId(state) || null;
    await save(roomId, state);
    return json(200, {
      success: true,
      kind: 'supabase',
      roomId,
      updatedPlayers: updated,
      missingPlayers: missing,
      speakerPlayerId: state.speakerPlayerId ?? null,
      activePlayerId: state.activePlayerId ?? null,
    });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/players/update$`), async (_req, body, [rawCode]) => {
    const roomCode = rawCode.toUpperCase();
    const rawId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
    const rawName = typeof body.playerName === 'string' ? body.playerName.trim() : '';
    if (!rawId && !rawName) return json(400, { success: false, error: 'playerId or playerName must be provided' });

    const patch: Json = {};
    if (body.faction !== undefined) {
      if (typeof body.faction !== 'string') return json(400, { success: false, error: 'faction must be a string' });
      patch.faction = body.faction;
    }
    if (body.color !== undefined) {
      if (typeof body.color !== 'string') return json(400, { success: false, error: 'color must be a string' });
      patch.color = body.color;
    }
    const readyVal = parseOptionalBoolean(body.isReady);
    const hostVal = parseOptionalBoolean(body.isHost);

    requireDb();
    const room = await deps.findRoomByCode(roomCode);
    if (!room) return json(404, { success: false, error: 'Room not found', kind: 'supabase', roomCode });
    const roomId = room.id;

    let playerId = rawId;
    if (!playerId) {
      const matches = (await deps.listPlayers(roomId)).filter((p) => p.name === rawName);
      if (matches.length === 0) return json(404, { success: false, error: 'Player not found in Supabase room', kind: 'supabase', roomCode, roomId });
      if (matches.length > 1) return json(400, { success: false, error: 'Multiple players share this name; use playerId instead', kind: 'supabase', roomCode, roomId });
      playerId = matches[0].id;
    }

    const dbPatch: Json = { ...patch };
    if (readyVal !== undefined) dbPatch.is_ready = readyVal;
    if (hostVal !== undefined) dbPatch.is_host = hostVal;
    if (Object.keys(dbPatch).length === 0) return json(400, { success: false, error: 'No fields to update' });

    const changed = await deps.updatePlayer(roomId, playerId, dbPatch);
    if (!changed) return json(404, { success: false, error: 'Player not found in Supabase room', kind: 'supabase', roomCode, roomId });

    // Keep the game state in step, as the old server did.
    const state = (await deps.loadState(roomId)) as State | null;
    if (state && Array.isArray(state.players)) {
      const sp = findPlayerByIdOrName(state, playerId) || (rawName ? findPlayerByIdOrName(state, rawName) : null);
      if (sp) {
        if ('faction' in patch) sp.faction = patch.faction;
        if ('color' in patch) sp.color = patch.color;
        if (readyVal !== undefined) sp.isReady = readyVal;
        if (hostVal !== undefined) sp.isHost = hostVal;
        await saveState(roomId, state);
      }
    }
    return json(200, { success: true, kind: 'supabase', roomCode, roomId, playerId });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/speaker/set$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const player = requirePlayer(state, body.playerId);
    state.speakerPlayerId = player.id;
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/speaker/unset$`), async (_req, _body, [code]) => {
    const { roomId, state } = await roomContext(code);
    state.speakerPlayerId = null;
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/strategy/set$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    if (!body.playerId || typeof body.playerId !== 'string') return json(400, { success: false, error: 'playerId must be provided' });
    const card = typeof body.strategyCard === 'string' && body.strategyCard.trim() !== ''
      ? body.strategyCard
      : typeof body.strategyId === 'string' ? body.strategyId : null;
    if (!card || !card.trim()) return json(400, { success: false, error: 'strategyId or strategyCard must be provided' });
    const player = requirePlayer(state, body.playerId);
    player.strategyCard = card;
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/strategy/unset$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const player = requirePlayer(state, body.playerId);
    delete player.strategyCard;
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/turn/end$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const player = requirePlayer(state, body.playerId);
    requireActive(state, player, 'end the turn');
    applyEndOfTurnTiming(state, player.id as string, deps.now());
    state.currentTurnStartTime = null;
    state.currentPlayerIndex = advanceToNextPlayerIndex(state);
    state.activePlayerId = resolveActivePlayerId(state);
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/pass$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const player = requirePlayer(state, body.playerId);
    requireActive(state, player, 'pass');
    player.hasPassed = true;
    applyEndOfTurnTiming(state, player.id as string, deps.now());
    state.currentTurnStartTime = null;
    state.currentPlayerIndex = advanceToNextPlayerIndex(state);
    state.activePlayerId = resolveActivePlayerId(state);
    await save(roomId, state);
    return json(200, { success: true });
  });

  post(new RegExp(`^/api/rooms/${ROOM}/pass/unset$`), async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const key = (typeof body.playerId === 'string' && body.playerId.trim()) ||
      (typeof body.playerName === 'string' ? body.playerName.trim() : '');
    if (!key) return json(400, { success: false, error: 'playerId or playerName must be provided' });
    const player = findPlayerByIdOrName(state, key);
    if (!player) return json(400, { success: false, error: 'playerId not found in game state' });
    player.hasPassed = false;
    state.activePlayerId = resolveActivePlayerId(state);
    await save(roomId, state);
    return json(200, { success: true });
  });

  const setAllPassed = (forceFalse: boolean): Handler => async (_req, body, [code]) => {
    const { roomId, state } = await roomContext(code);
    const hasPassed = forceFalse ? false : parseOptionalBoolean(body.hasPassed) ?? false;
    const clearTurnTimer = parseOptionalBoolean(body.clearTurnTimer) ?? false;
    if (state.players.length === 0) return json(400, { success: false, error: 'No players in game state' });
    state.players.forEach((p) => {
      if (p && typeof p === 'object') p.hasPassed = hasPassed;
    });
    if (clearTurnTimer) state.currentTurnStartTime = null;
    state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
    state.activePlayerId = resolveActivePlayerId(state) || null;
    await save(roomId, state);
    return json(200, {
      success: true,
      kind: 'supabase',
      hasPassed,
      clearTurnTimer,
      activePlayerId: state.activePlayerId,
      currentPlayerIndex: state.currentPlayerIndex,
      players: passSummary(state),
    });
  };
  post(new RegExp(`^/api/rooms/${ROOM}/pass/set-all$`), setAllPassed(false));
  post(new RegExp(`^/api/rooms/${ROOM}/reset-all$`), setAllPassed(true));

  // Must come after the more specific /api/rooms/... routes above.
  get(new RegExp(`^/api/rooms/${ROOM}$`), async (_req, _body, [code]) => lookupRoomResponse(code));

  // ---- Diagnostics ---------------------------------------------------------

  get(/^\/api\/diagnostics\/supabase-admin$/, async () =>
    json(200, {
      ok: !deps.configError,
      configError: deps.configError,
      hasUrl: Boolean(deps.supabaseUrlHost),
      hasServiceRoleKey: !deps.configError,
      urlHost: deps.supabaseUrlHost,
      nodeEnv: 'production',
      serverTime: new Date(deps.now()).toISOString(),
      runtime: 'supabase-edge-function',
    }));

  get(/^\/api\/metrics$/, async (req) => {
    requireDiagnostics(req);
    return json(200, {
      ok: true,
      serverTime: new Date(deps.now()).toISOString(),
      note: 'Request metrics are in the Supabase dashboard (Edge Functions → ti4-api → Logs).',
    });
  });

  get(new RegExp(`^/api/diagnostics/rooms/${ROOM}$`), async (req, _body, [rawCode]) => {
    requireDiagnostics(req);
    requireDb();
    const roomCode = rawCode.toUpperCase();
    const room = await deps.findRoomByCode(roomCode);
    if (!room) return json(404, { kind: 'supabase', roomCode, roomId: null, registered: false, error: 'Room not found' });
    const state = (await deps.loadState(room.id)) as State | null;
    return json(200, {
      kind: 'supabase',
      roomCode,
      roomId: room.id,
      registered: true,
      stateError: state ? null : 'Game state not initialized for this room',
      hasGameState: Boolean(state),
      players: Array.isArray(state?.players) ? passSummary(state as State) : [],
      activePlayerId: state ? resolveActivePlayerId(state) ?? null : null,
      speakerPlayerId: state?.speakerPlayerId ?? null,
      currentPhase: state?.currentPhase ?? null,
      currentPlayerIndex: typeof state?.currentPlayerIndex === 'number' ? state.currentPlayerIndex : null,
    });
  });

  post(new RegExp(`^/api/diagnostics/rooms/${ROOM}/simulate$`), async (req, body, [code]) => {
    requireDiagnostics(req);
    const action = String(body.action ?? '').trim();
    const dryRun = Boolean(body.dryRun);
    const { roomCode, roomId, state } = await roomContext(code);
    const player = typeof body.playerId === 'string' ? findPlayerByIdOrName(state, body.playerId) : null;
    const needPlayer = () => {
      if (!player) throw new HttpError(400, { success: false, error: 'playerId must be provided and match a player' });
      return player;
    };
    switch (action) {
      case 'speaker/set': state.speakerPlayerId = needPlayer().id; break;
      case 'speaker/unset': state.speakerPlayerId = null; break;
      case 'strategy/set': {
        const p = needPlayer();
        const card = String(body.strategyCard ?? '').trim();
        if (!card) return json(400, { success: false, error: 'strategyCard must be provided' });
        p.strategyCard = card;
        break;
      }
      case 'strategy/unset': delete needPlayer().strategyCard; break;
      case 'turn/end':
      case 'pass': {
        const p = needPlayer();
        requireActive(state, p, action === 'pass' ? 'pass' : 'end the turn');
        if (action === 'pass') p.hasPassed = true;
        state.currentTurnStartTime = null;
        state.currentPlayerIndex = advanceToNextPlayerIndex(state);
        state.activePlayerId = resolveActivePlayerId(state);
        break;
      }
      default:
        return json(400, {
          success: false,
          error: 'Invalid action',
          allowed: ['speaker/set', 'speaker/unset', 'strategy/set', 'strategy/unset', 'turn/end', 'pass'],
        });
    }
    if (dryRun) return json(200, { success: true, dryRun: true, roomCode, kind: 'supabase' });
    await save(roomId, state);
    return json(200, { success: true, roomCode, kind: 'supabase', roomId });
  });

  // ---- Hardware controllers -----------------------------------------------

  post(/^\/api\/register-controller$/, async (req, body, _p, url) => {
    const { controllerId, playerBindings } = body;
    if (!controllerId || typeof controllerId !== 'string') {
      return json(400, { error: 'controllerId must be a non-empty string' });
    }
    if (!playerBindings || typeof playerBindings !== 'object' || Array.isArray(playerBindings)) {
      return json(400, { error: 'playerBindings must be an object' });
    }
    requireDb();
    const tableCode = normalizeTableCode(body.tableCode ?? url.searchParams.get('table') ?? req.headers.get('x-table-code')) || null;
    const previous = await deps.getBinding(controllerId);
    await deps.saveBinding({
      controller_id: controllerId,
      table_code: tableCode ?? previous?.table_code ?? null,
      player_bindings: playerBindings as Record<string, string | null>,
    });
    return json(200, { ok: true, controllerId, playerBindings });
  });

  post(/^\/api\/button$/, async (req, body, _p, url) => {
    const { controllerId, playerSlot, action, timestamp } = body;
    if (!controllerId) return json(400, { error: 'controllerId is required' });
    if (playerSlot === undefined || playerSlot === null) return json(400, { error: 'playerSlot is required' });
    if (!action) return json(400, { error: 'action is required' });

    const id = String(controllerId);
    let tableCode = normalizeTableCode(body.tableCode ?? body.table ?? url.searchParams.get('table') ?? req.headers.get('x-table-code'));
    const binding = deps.configError ? null : await deps.getBinding(id);
    if (!tableCode) tableCode = normalizeTableCode(binding?.table_code);
    if (!tableCode) {
      return json(400, {
        error: 'tableCode is required',
        hint: 'Add "tableCode" to the body (or ?table=… to the URL). It is the code shown in the tracker under Hardware Controllers, e.g. table-k3m9qx2a.',
      });
    }

    const slot = typeof playerSlot === 'string' && playerSlot.trim() !== '' ? Number(playerSlot) : playerSlot;
    const payload: Json = {
      controllerId: id,
      playerSlot: slot,
      action: String(action).trim().toUpperCase(),
      playerId: binding?.player_bindings?.[String(playerSlot)] ?? null,
      timestamp: typeof timestamp === 'number' ? timestamp : deps.now(),
    };
    if (typeof body.seq === 'number') payload.seq = body.seq;

    let status: number;
    try {
      status = await deps.broadcast(CONTROLLER_TOPIC_PREFIX + tableCode, CONTROLLER_EVENT, payload);
    } catch (e) {
      return json(502, { error: `Could not reach Supabase Realtime: ${(e as Error).message}` });
    }
    if (status < 200 || status >= 300) return json(502, { error: `Supabase Realtime returned ${status}` });
    return json(200, { ok: true });
  });

  get(/^\/api\/bindings$/, async () => {
    requireDb();
    const bindings: Record<string, unknown> = {};
    for (const row of await deps.listBindings()) bindings[row.controller_id] = row.player_bindings;
    return json(200, { bindings, count: Object.keys(bindings).length });
  });

  // ---- Dispatch -------------------------------------------------------------

  return async function handle(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
    const url = new URL(req.url);
    const path = routePath(url.pathname);

    let body: Json = {};
    if (req.method === 'POST') {
      const text = await req.text();
      if (text.trim()) {
        try {
          const parsed = JSON.parse(text);
          body = parsed && typeof parsed === 'object' ? (parsed as Json) : {};
        } catch {
          return json(400, {
            success: false,
            error: 'Invalid JSON body',
            hint: 'Send raw JSON with Content-Type: application/json. Example body: {"roomCode":"ABC123","playerName":"Alice"}',
          });
        }
      }
    }

    for (const [method, re, handler] of routes) {
      if (method !== req.method) continue;
      const m = re.exec(path);
      if (!m) continue;
      try {
        return await handler(req, body, m.slice(1), url);
      } catch (e) {
        if (e instanceof HttpError) return json(e.status, e.body);
        console.error('[ti4-api]', e);
        return json(500, { success: false, error: 'Internal server error', requestId: req.headers.get('x-request-id') || undefined });
      }
    }
    return json(404, { error: 'Not found', path: url.pathname });
  };
}
