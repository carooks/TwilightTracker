import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { randomUUID as uuidv4 } from 'node:crypto';
import cors from 'cors';
import { getSupabaseAdminClient, getSupabaseAdminConfigError } from './lib/supabaseAdmin.js';

const app = express();
const httpServer = createServer(app);

// CORS configuration for production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? [
        /\.netlify\.app$/, // Allow all Netlify deploy URLs
        'https://twilighttracker.netlify.app', // Your main Netlify URL (update this after deployment)
        'http://localhost:5173', // Local development
      ]
    : '*', // Allow all origins in development
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

// Lightweight in-memory metrics (no persistence; resets on deploy)
const metrics = {
  startedAtMs: Date.now(),
  requestsTotal: 0,
  responsesTotal: 0,
  errors5xxTotal: 0,
  responsesByStatus: {},
  routes: {},
  latencyMsRecent: [], // sliding window
  latencyMsTotal: 0,
  latencyMsMax: 0,
};

function normalizePathForMetrics(pathname) {
  const path = String(pathname || '');
  return path
    // UUIDs
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, ':id')
    // Common room code shape
    .replace(/\/api\/rooms\/[A-Z0-9]{6}(?=\/|$)/g, '/api/rooms/:roomCode')
    // Numeric segments
    .replace(/\/(\d+)(?=\/|$)/g, '/:n');
}

function recordMetricCount(obj, key, inc = 1) {
  obj[key] = (obj[key] || 0) + inc;
}

function percentile(values, p) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx] || 0;
}

// Minimal request logging + metrics (helps in Railway where missing routes otherwise show no logs)
app.use((req, res, next) => {
  const start = Date.now();
  metrics.requestsTotal += 1;

  res.on('finish', () => {
    const ms = Date.now() - start;
    metrics.responsesTotal += 1;
    metrics.latencyMsTotal += ms;
    metrics.latencyMsMax = Math.max(metrics.latencyMsMax, ms);

    metrics.latencyMsRecent.push(ms);
    if (metrics.latencyMsRecent.length > 200) metrics.latencyMsRecent.shift();

    const status = res.statusCode;
    recordMetricCount(metrics.responsesByStatus, String(status), 1);
    if (status >= 500) metrics.errors5xxTotal += 1;

    const routeKey = `${req.method} ${normalizePathForMetrics(req.path)}`;
    recordMetricCount(metrics.routes, routeKey, 1);

    // Only log non-2xx by default to avoid noisy logs
    if (status >= 300) {
      console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${status} (${ms}ms)`);
    }
  });

  next();
});

const PORT = process.env.PORT || 3001;

// Express 4 does not automatically catch rejected promises from async route handlers.
// Wrap async handlers to avoid unhandled promise rejections that can crash the process.
function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

// Root endpoint for Railway to detect the service
app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Twilight Tracker API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      rooms: '/api/rooms/*',
      hardware: '/api/button, /api/register-controller'
    }
  });
});

// Store active game rooms
const rooms = new Map();
// Map connection to room and player
const connections = new Map();
// Hardware controller bindings: controllerId -> { [playerSlot: number]: playerId }
const controllerBindings = new Map();

// Registered multiplayer room codes (used to bridge Supabase-created rooms into this API)
// roomCode -> { code, source, roomId, registeredAt, lastSeenAt }
const registeredRooms = new Map();

// Supabase admin client (server-side only). Requires a SERVICE ROLE key.
// Configure via Railway env vars:
// - SUPABASE_URL=https://<project>.supabase.co
// - SUPABASE_SERVICE_ROLE_KEY=<service_role_jwt>
const supabaseAdminStartupConfigError = getSupabaseAdminConfigError();
if (supabaseAdminStartupConfigError) {
  console.warn(`[SUPABASE ADMIN] Disabled: ${supabaseAdminStartupConfigError}`);
}

// Generate a simple 6-character room code
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Create a new game room
app.post('/api/rooms/create', (req, res) => {
  const roomCode = generateRoomCode();
  const roomId = uuidv4();
  
  const room = {
    id: roomId,
    code: roomCode,
    hostId: null,
    players: [],
    gameState: null,
    createdAt: Date.now(),
  };
  
  rooms.set(roomCode, room);
  
  console.log(`[ROOM CREATED] Code: ${roomCode}, ID: ${roomId}`);
  
  res.json({ roomCode, roomId });
});

// Join a room
app.post('/api/rooms/join', asyncRoute(async (req, res) => {
  const { roomCode, playerName } = req.body || {};

  const code = String(roomCode || '').trim().toUpperCase();
  const name = String(playerName || '').trim();

  if (!code || code.length !== 6) {
    return res.status(400).json({ error: 'roomCode must be a 6-character code' });
  }
  if (!name) {
    return res.status(400).json({ error: 'playerName must be provided' });
  }

  const legacyRoom = rooms.get(code);
  if (legacyRoom) {
    // Check if player already exists
    const existingPlayer = legacyRoom.players.find((p) => p.name === name);
    if (existingPlayer) {
      return res.json({
        success: true,
        kind: 'legacy',
        playerId: existingPlayer.id,
        roomId: legacyRoom.id,
      });
    }

    const playerId = uuidv4();
    const player = {
      id: playerId,
      name,
      faction: null,
      isReady: false,
      joinedAt: Date.now(),
    };

    legacyRoom.players.push(player);
    console.log(`[PLAYER JOINED] ${name} joined room ${code}`);

    // Broadcast update to all connections in this room
    broadcastToRoom(code, {
      type: 'PLAYER_JOINED',
      player,
      players: legacyRoom.players,
    });

    return res.json({ success: true, kind: 'legacy', playerId, roomId: legacyRoom.id });
  }

  // If this isn't a legacy room, try joining a Supabase room (requires admin config).
  const sb = getSupabaseAdminClient();
  if (!sb) {
    const hint = 'This server can only join legacy in-memory rooms unless SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.';
    return res.status(404).json({ error: 'Room not found', roomCode: code, hint });
  }

  const { data: roomRow, error: roomErr } = await sb
    .from('rooms')
    .select('id,code,max_players')
    .eq('code', code)
    .single();

  if (roomErr || !roomRow?.id) {
    const reg = registeredRooms.get(code) || null;

    let urlHost = null;
    try {
      const raw = (process.env.SUPABASE_URL || '').trim();
      if (raw) urlHost = new URL(raw).host;
    } catch {
      urlHost = null;
    }

    const hint = reg
      ? 'Room code was registered with this API, but the room was not found in the server\'s configured Supabase project. Ensure Railway env vars SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY point at the SAME Supabase project the host UI is using.'
      : 'Room not found in the server\'s configured Supabase project. If the room was created via the Netlify UI, ensure the Railway server is configured with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for that same project.';

    return res.status(404).json({
      error: 'Room not found',
      roomCode: code,
      kind: 'supabase',
      hint,
      registered: Boolean(reg),
      registeredRoomId: reg?.roomId || null,
      supabaseUrlHost: urlHost,
    });
  }

  const roomId = roomRow.id;

  const { data: existingPlayers, error: playersErr } = await sb
    .from('players')
    .select('id,name,is_host,faction')
    .eq('room_id', roomId);

  if (playersErr) {
    return res.status(500).json({ error: playersErr.message || 'Failed to list room players', kind: 'supabase' });
  }

  const existingPlayer = (existingPlayers || []).find((p) => p?.name === name);
  if (existingPlayer?.id) {
    return res.json({ success: true, kind: 'supabase', playerId: existingPlayer.id, roomId });
  }

  const maxPlayers = typeof roomRow.max_players === 'number' ? roomRow.max_players : 8;
  // Host rows are operator/bridge entries and do not consume player slots.
  const actualPlayers = (existingPlayers || []).filter((p) => !p?.is_host);
  if (actualPlayers.length >= maxPlayers) {
    return res.status(400).json({ error: 'Room is full', kind: 'supabase', roomId });
  }

  const newPlayerId = uuidv4();
  const { error: insertErr } = await sb
    .from('players')
    .insert({
      id: newPlayerId,
      room_id: roomId,
      name,
      is_host: false,
      is_ready: false,
      faction: '',
      color: '',
    });

  if (insertErr) {
    return res.status(500).json({ error: insertErr.message || 'Failed to join room', kind: 'supabase', roomId });
  }

  // Keep registry warm for discovery endpoints.
  const now = Date.now();
  const prev = registeredRooms.get(code);
  registeredRooms.set(code, {
    code,
    source: prev?.source || 'supabase',
    roomId,
    registeredAt: prev?.registeredAt ?? now,
    lastSeenAt: now,
  });

  return res.json({ success: true, kind: 'supabase', playerId: newPlayerId, roomId });
}));

// Get room info
app.get('/api/rooms/:roomCode', asyncRoute(async (req, res) => {
  const roomCode = String(req.params.roomCode || '').toUpperCase();
  const room = rooms.get(roomCode);

  if (room) {
    return res.json({
      code: room.code,
      players: room.players,
      gameState: room.gameState,
      source: 'legacy',
    });
  }

  // Fallback: registered room codes (e.g. Supabase multiplayer)
  const reg = registeredRooms.get(roomCode);
  if (reg) {
    registeredRooms.set(roomCode, { ...reg, lastSeenAt: Date.now() });
    return res.json({
      code: roomCode,
      players: [],
      gameState: null,
      registered: true,
      source: reg.source,
      roomId: reg.roomId,
    });
  }

  // Final fallback: if Supabase admin is configured, resolve the room directly from DB.
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('rooms')
      .select('id,code,status')
      .eq('code', roomCode)
      .single();

    if (!error && data?.id) {
      const now = Date.now();
      registeredRooms.set(roomCode, {
        code: roomCode,
        source: 'supabase',
        roomId: data.id,
        registeredAt: now,
        lastSeenAt: now,
      });

      return res.json({
        code: roomCode,
        players: [],
        gameState: null,
        registered: true,
        source: 'supabase',
        roomId: data.id,
        status: data.status || null,
      });
    }
  }

  return res.status(404).json({ error: 'Room not found' });
}));

// Back-compat endpoint:
// - /api/rooms?roomcode=ABC123 (or roomCode/code)
// - /api/rooms (no query) -> list known rooms (legacy in-memory + registered)
app.get('/api/rooms', asyncRoute(async (req, res) => {
  const raw = req.query.roomcode || req.query.roomCode || req.query.code;

  // If no room code provided, return a list of rooms for controller discovery.
  if (!raw || typeof raw !== 'string') {
    const legacyRooms = Array.from(rooms.values()).map((r) => ({
      code: r.code,
      source: 'legacy',
      createdAt: r.createdAt,
      playersCount: Array.isArray(r.players) ? r.players.length : 0,
    }));

    const bridgedRooms = Array.from(registeredRooms.values()).map((r) => ({
      code: r.code,
      source: r.source,
      roomId: r.roomId,
      registeredAt: r.registeredAt,
      lastSeenAt: r.lastSeenAt,
    }));

    // De-duplicate by code (prefer bridged/registered entries)
    const map = new Map();
    for (const r of legacyRooms) map.set(r.code, r);
    for (const r of bridgedRooms) map.set(r.code, r);

    const list = Array.from(map.values()).sort((a, b) => (a.code || '').localeCompare(b.code || ''));
    return res.json({ rooms: list, count: list.length });
  }

  const roomCode = raw.toUpperCase();
  const room = rooms.get(roomCode);
  if (room) {
    return res.json({
      code: room.code,
      players: room.players,
      gameState: room.gameState,
      source: 'legacy',
    });
  }

  // Fallback: registered room codes (e.g. Supabase multiplayer)
  const reg = registeredRooms.get(roomCode);
  if (reg) {
    registeredRooms.set(roomCode, { ...reg, lastSeenAt: Date.now() });
    return res.json({
      code: roomCode,
      players: [],
      gameState: null,
      registered: true,
      source: reg.source,
      roomId: reg.roomId,
    });
  }

  // Final fallback: if Supabase admin is configured, resolve the room directly from DB.
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('rooms')
      .select('id,code,status')
      .eq('code', roomCode)
      .single();

    if (!error && data?.id) {
      const now = Date.now();
      registeredRooms.set(roomCode, {
        code: roomCode,
        source: 'supabase',
        roomId: data.id,
        registeredAt: now,
        lastSeenAt: now,
      });

      return res.json({
        code: roomCode,
        players: [],
        gameState: null,
        registered: true,
        source: 'supabase',
        roomId: data.id,
        status: data.status || null,
      });
    }
  }

  return res.status(404).json({
    error: 'Room not found',
    roomCode,
    hint: 'This server stores legacy rooms in-memory and also supports bridged registrations. If you are using Supabase multiplayer, configure SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY on the server (or have the host call /api/rooms/register).' 
  });
}));

// Register a room code (used by the host UI when rooms are created in Supabase)
app.post('/api/rooms/register', (req, res) => {
  const { roomCode, code, roomId, source } = req.body || {};
  const raw = (roomCode || code);

  if (!raw || typeof raw !== 'string') {
    return res.status(400).json({ error: 'roomCode must be provided' });
  }

  const normalized = raw.trim().toUpperCase();
  // Keep validation loose but helpful: 6 chars, alphanumeric.
  if (normalized.length !== 6 || !/^[A-Z0-9]{6}$/.test(normalized)) {
    return res.status(400).json({ error: 'roomCode must be a 6-character alphanumeric code' });
  }

  const now = Date.now();
  const prev = registeredRooms.get(normalized);
  const entry = {
    code: normalized,
    source: typeof source === 'string' && source ? source : 'supabase',
    roomId: typeof roomId === 'string' && roomId ? roomId : (prev?.roomId ?? null),
    registeredAt: prev?.registeredAt ?? now,
    lastSeenAt: now,
  };

  registeredRooms.set(normalized, entry);
  console.log(`[ROOM REGISTERED] Code: ${normalized} (source=${entry.source})`);

  return res.json({ ok: true, room: entry });
});

// ============================================================================
// ROOM ACTION REST ENDPOINTS
// ============================================================================

function ensureSupabaseAdmin(res) {
  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    const configError = getSupabaseAdminConfigError();
    res.status(501).json({
      success: false,
      error: 'Supabase admin not configured on server',
      hint: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Railway to allow room action endpoints to modify Supabase rooms.',
      configError: configError || undefined,
    });
    return null;
  }
  return supabaseAdmin;
}

async function resolveSupabaseRoomIdByCode(roomCode, supabaseAdmin) {
  const existing = registeredRooms.get(roomCode);
  if (existing?.roomId) return existing.roomId;
  if (!supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin
    .from('rooms')
    .select('id')
    .eq('code', roomCode)
    .single();

  if (error || !data?.id) return null;

  // Update registry so future calls are cheaper.
  if (existing) {
    registeredRooms.set(roomCode, { ...existing, roomId: data.id, lastSeenAt: Date.now() });
  } else {
    const now = Date.now();
    registeredRooms.set(roomCode, {
      code: roomCode,
      source: 'supabase',
      roomId: data.id,
      registeredAt: now,
      lastSeenAt: now,
    });
  }

  return data.id;
}

async function loadSupabaseGameState(roomId, supabaseAdmin) {
  if (!supabaseAdmin) return { state: null, error: 'Supabase admin not configured' };
  const { data, error } = await supabaseAdmin
    .from('game_states')
    .select('state_json')
    .eq('room_id', roomId)
    .single();

  if (error) {
    // Most common case: no row yet.
    return { state: null, error: 'Game state not initialized for this room' };
  }

  return { state: data?.state_json ?? null, error: null };
}

async function ensureSupabaseGameStateInitialized(roomId, roomCode, supabaseAdmin) {
  // If a state already exists, use it.
  const existing = await loadSupabaseGameState(roomId, supabaseAdmin);
  if (existing.state && typeof existing.state === 'object') {
    return { state: existing.state, initialized: false, error: null };
  }

  // Seed a minimal state from the players table.
  const { data: playersRows, error: playersError } = await supabaseAdmin
    .from('players')
    .select('id,name,faction,color,is_ready,is_host')
    .eq('room_id', roomId);

  if (playersError) {
    return { state: null, initialized: false, error: playersError.message || 'Failed to load players for state init' };
  }

  const state = createMinimalGameStateFromPlayers(playersRows || []);
  const saved = await saveSupabaseGameState(roomId, state, supabaseAdmin);
  if (!saved.ok) {
    return { state: null, initialized: false, error: saved.error || 'Failed to initialize game state' };
  }

  console.log(`[STATE INIT] Seeded minimal game state for room ${roomCode} (${roomId})`);
  return { state, initialized: true, error: null };
}

async function saveSupabaseGameState(roomId, state, supabaseAdmin) {
  if (!supabaseAdmin) return { ok: false, error: 'Supabase admin not configured' };
  const { error } = await supabaseAdmin
    .from('game_states')
    .upsert(
      {
        room_id: roomId,
        state_json: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'room_id' }
    );
  if (error) return { ok: false, error: error.message || 'Failed to update game state' };
  return { ok: true, error: null };
}

async function getRoomActionContext(req, res) {
  const roomCode = req.params.roomCode.toUpperCase();
  const legacyRoom = rooms.get(roomCode);
  if (legacyRoom) {
    return { kind: 'legacy', roomCode, room: legacyRoom };
  }

  const sb = ensureSupabaseAdmin(res);
  if (!sb) return null;

  const roomId = await resolveSupabaseRoomIdByCode(roomCode, sb);
  if (!roomId) {
    res.status(404).json({ success: false, error: 'Room not found' });
    return null;
  }

  const ensured = await ensureSupabaseGameStateInitialized(roomId, roomCode, sb);
  const state = ensured.state;
  if (!state || typeof state !== 'object') {
    res.status(400).json({ success: false, error: ensured.error || 'Game state not initialized for this room' });
    return null;
  }
  if (!Array.isArray(state.players)) {
    res.status(400).json({ success: false, error: 'Game state players not initialized for this room' });
    return null;
  }

  return { kind: 'supabase', roomCode, roomId, state, sb };
}

function createMinimalGameStateFromPlayers(players) {
  const normalizedPlayers = Array.isArray(players)
    ? players
        .map((p) => ({
          id: p?.id ?? null,
          name: p?.name ?? null,
          faction: p?.faction ?? '',
          color: p?.color ?? '',
          isReady: typeof p?.isReady === 'boolean' ? p.isReady : Boolean(p?.is_ready),
          isHost: typeof p?.isHost === 'boolean' ? p.isHost : Boolean(p?.is_host),
          hasPassed: Boolean(p?.hasPassed),
        }))
        .filter((p) => typeof p.id === 'string' && p.id)
    : [];

  return {
    players: normalizedPlayers,
    currentPhase: 'Lobby',
    currentPlayerIndex: 0,
    speakerPlayerId: null,
    activePlayerId: normalizedPlayers.length > 0 ? normalizedPlayers[0].id : null,
    currentTurnStartTime: null,
    turnOrder: [],
  };
}

function getRoomFromRequest(req, res) {
  const roomCode = req.params.roomCode.toUpperCase();
  const room = rooms.get(roomCode);
  if (!room) {
    res.status(404).json({ success: false, error: 'Room not found' });
    return null;
  }
  return room;
}

function requireGameState(room, res) {
  if (!room.gameState || typeof room.gameState !== 'object') {
    res.status(400).json({ success: false, error: 'Game state not initialized for this room' });
    return null;
  }
  if (!Array.isArray(room.gameState.players)) {
    res.status(400).json({ success: false, error: 'Game state players not initialized for this room' });
    return null;
  }
  return room.gameState;
}

function resolveActivePlayerId(state) {
  if (state.currentPhase === 'Action' && Array.isArray(state.turnOrder) && state.turnOrder.length > 0) {
    return state.turnOrder[state.currentPlayerIndex];
  }
  return state.players?.[state.currentPlayerIndex]?.id;
}

function findPlayerByIdOrName(state, playerIdOrName) {
  if (!state || !Array.isArray(state.players)) return null;
  const raw = String(playerIdOrName || '').trim();
  if (!raw) return null;
  return state.players.find((p) => p?.id === raw) || state.players.find((p) => p?.name === raw) || null;
}

function parseOptionalBoolean(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === '1' || v === 'yes' || v === 'y') return true;
    if (v === 'false' || v === '0' || v === 'no' || v === 'n') return false;
  }
  return undefined;
}

function ensurePlayerTimingFields(player) {
  if (!player || typeof player !== 'object') return;
  if (typeof player.totalTurns !== 'number') player.totalTurns = 0;
  if (typeof player.totalTimeMs !== 'number') player.totalTimeMs = 0;
  if (!player.timeByPhase || typeof player.timeByPhase !== 'object') {
    player.timeByPhase = { Strategy: 0, Action: 0, Status: 0, Agenda: 0 };
  }
  // Coerce missing phase keys
  if (typeof player.timeByPhase.Strategy !== 'number') player.timeByPhase.Strategy = 0;
  if (typeof player.timeByPhase.Action !== 'number') player.timeByPhase.Action = 0;
  if (typeof player.timeByPhase.Status !== 'number') player.timeByPhase.Status = 0;
  if (typeof player.timeByPhase.Agenda !== 'number') player.timeByPhase.Agenda = 0;
}

function ensureStateTurnHistoryFields(state) {
  if (!state || typeof state !== 'object') return;
  if (!Array.isArray(state.turns)) state.turns = [];
  if (typeof state.currentRound !== 'number') state.currentRound = 1;
  if (typeof state.currentPhase !== 'string') state.currentPhase = 'Action';
}

function applyEndOfTurnTiming(state, playerId, now) {
  if (!state || typeof state !== 'object') return;
  if (typeof now !== 'number') return;

  ensureStateTurnHistoryFields(state);

  const start = (typeof state.currentTurnStartTime === 'number') ? state.currentTurnStartTime : null;
  if (!start) return;

  const durationMs = Math.max(0, now - start);
  const player = Array.isArray(state.players)
    ? state.players.find((p) => p && typeof p === 'object' && p.id === playerId)
    : null;
  if (player) {
    ensurePlayerTimingFields(player);
    player.totalTurns += 1;
    player.totalTimeMs += durationMs;
    const phase = String(state.currentPhase || 'Action');
    if (player.timeByPhase && phase in player.timeByPhase) {
      player.timeByPhase[phase] += durationMs;
    }
  }

  state.turns.push({
    id: `turn_${now}_${Math.random()}`,
    playerId,
    roundNumber: state.currentRound,
    phase: state.currentPhase,
    startTime: start,
    endTime: now,
    durationMs,
  });
}

function advanceToNextPlayerIndex(state) {
  // Action phase: respect turn order and skip passed players
  if (state.currentPhase === 'Action' && Array.isArray(state.turnOrder) && state.turnOrder.length > 0) {
    const turnOrderLength = state.turnOrder.length;
    let nextIndex = (state.currentPlayerIndex + 1) % turnOrderLength;
    let attempts = 0;

    while (attempts < turnOrderLength) {
      const nextPlayerId = state.turnOrder[nextIndex];
      const nextPlayer = state.players.find((p) => p.id === nextPlayerId);
      if (nextPlayer && !nextPlayer.hasPassed) {
        return nextIndex;
      }
      nextIndex = (nextIndex + 1) % turnOrderLength;
      attempts++;
    }

    // Everyone has passed; keep the index where it is.
    return state.currentPlayerIndex;
  }

  // Other phases: simple round-robin
  if (!Array.isArray(state.players) || state.players.length === 0) return 0;
  return (state.currentPlayerIndex + 1) % state.players.length;
}

function normalizeIndex(value, length) {
  const n = Number.isFinite(value) ? value : 0;
  if (!Number.isFinite(length) || length <= 0) return 0;
  return ((n % length) + length) % length;
}

function pickBestCurrentPlayerIndex(state) {
  if (!state || !Array.isArray(state.players) || state.players.length === 0) return 0;

  // Action phase: currentPlayerIndex refers to turnOrder
  if (state.currentPhase === 'Action' && Array.isArray(state.turnOrder) && state.turnOrder.length > 0) {
    const bounded = normalizeIndex(state.currentPlayerIndex, state.turnOrder.length);
    const currentPlayerId = state.turnOrder[bounded];
    const currentPlayer = state.players.find((p) => p && typeof p === 'object' && p.id === currentPlayerId);
    if (currentPlayer && !currentPlayer.hasPassed) return bounded;

    // Otherwise, pick the first non-passed player in turn order.
    for (let i = 0; i < state.turnOrder.length; i++) {
      const playerId = state.turnOrder[i];
      const player = state.players.find((p) => p && typeof p === 'object' && p.id === playerId);
      if (player && !player.hasPassed) return i;
    }

    // Everyone has passed; keep the bounded index.
    return bounded;
  }

  // Other phases: currentPlayerIndex refers to players
  const bounded = normalizeIndex(state.currentPlayerIndex, state.players.length);
  const currentPlayer = state.players[bounded];
  if (currentPlayer && typeof currentPlayer === 'object' && !currentPlayer.hasPassed) return bounded;
  for (let i = 0; i < state.players.length; i++) {
    const player = state.players[i];
    if (player && typeof player === 'object' && !player.hasPassed) return i;
  }
  return bounded;
}

function broadcastGameState(roomCode, gameState) {
  broadcastToRoom(roomCode.toUpperCase(), {
    type: 'GAME_STATE_UPDATED',
    gameState,
  });
}

// Initialize game state for a room if missing (idempotent; does NOT overwrite an existing state).
// Useful to prevent "Game state not initialized" errors and to allow controller actions like speaker selection.
app.post('/api/rooms/:roomCode/state/init', asyncRoute(async (req, res) => {
  const roomCode = req.params.roomCode.toUpperCase();

  const legacyRoom = rooms.get(roomCode);
  if (legacyRoom) {
    if (legacyRoom.gameState && typeof legacyRoom.gameState === 'object') {
      return res.json({ success: true, kind: 'legacy', roomCode, initialized: false });
    }
    legacyRoom.gameState = createMinimalGameStateFromPlayers(legacyRoom.players || []);
    broadcastGameState(legacyRoom.code, legacyRoom.gameState);
    return res.json({ success: true, kind: 'legacy', roomCode, initialized: true });
  }

  const sb = ensureSupabaseAdmin(res);
  if (!sb) return;

  const roomId = await resolveSupabaseRoomIdByCode(roomCode, sb);
  if (!roomId) {
    return res.status(404).json({ success: false, error: 'Room not found' });
  }

  // If there is already a state row, do nothing.
  const existing = await loadSupabaseGameState(roomId, sb);
  if (existing.state && typeof existing.state === 'object') {
    return res.json({ success: true, kind: 'supabase', roomCode, roomId, initialized: false });
  }

  // Seed minimal state from the Supabase players table.
  const { data: playersRows, error: playersError } = await sb
    .from('players')
    .select('id,name,faction,color,is_ready,is_host')
    .eq('room_id', roomId);

  if (playersError) {
    return res.status(500).json({ success: false, error: playersError.message || 'Failed to load players for state init' });
  }

  const state = createMinimalGameStateFromPlayers(playersRows || []);
  const saved = await saveSupabaseGameState(roomId, state, sb);
  if (!saved.ok) {
    return res.status(500).json({ success: false, error: saved.error || 'Failed to initialize game state' });
  }

  return res.json({ success: true, kind: 'supabase', roomCode, roomId, initialized: true });
}));

// List players for a room (used by controllers/scripts to resolve player UUIDs).
// Returns a safe summary of players from the current game state.
app.get('/api/rooms/:roomCode/players', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const players = Array.isArray(state.players)
    ? state.players.map((p) => ({
        id: p?.id ?? null,
        name: p?.name ?? null,
        faction: p?.faction ?? null,
        color: p?.color ?? null,
        isReady: typeof p?.isReady === 'boolean' ? p.isReady : (typeof p?.is_ready === 'boolean' ? p.is_ready : null),
        isHost: typeof p?.isHost === 'boolean' ? p.isHost : (typeof p?.is_host === 'boolean' ? p.is_host : null),
        hasPassed: Boolean(p?.hasPassed),
        strategyCard: typeof p?.strategyCard === 'string' ? p.strategyCard : null,
      }))
    : [];

  return res.json({
    success: true,
    roomCode: ctx.roomCode,
    kind: ctx.kind,
    players,
    activePlayerId: resolveActivePlayerId(state) || null,
    speakerPlayerId: state?.speakerPlayerId ?? null,
  });
}));

// Batch update in-game state fields (desync recovery / controller sync).
// Applies to the canonical game state (legacy in-memory or Supabase game_states.state_json).
// Body:
// {
//   players: Array<{ playerId?: string, playerName?: string, strategyCard?: string|null, hasPassed?: boolean }>,
//   speakerPlayerId?: string,
//   speakerPlayerName?: string,
//   speaker?: string, // convenience: treated as id-or-name
//   clearTurnTimer?: boolean,
//   ignoreMissingPlayers?: boolean
// }
app.post('/api/rooms/:roomCode/state/update', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const ignoreMissingPlayers = parseOptionalBoolean(req.body?.ignoreMissingPlayers) ?? false;
  const requestedClearTurnTimer = parseOptionalBoolean(req.body?.clearTurnTimer);
  const clearTurnTimer = requestedClearTurnTimer ?? false;

  const patchesRaw = req.body?.players;
  if (patchesRaw !== undefined && !Array.isArray(patchesRaw)) {
    return res.status(400).json({ success: false, error: 'players must be an array when provided' });
  }

  const missing = [];
  const updated = [];

  const patches = Array.isArray(patchesRaw) ? patchesRaw : [];
  for (const entry of patches) {
    const playerId = (typeof entry?.playerId === 'string') ? entry.playerId.trim() : '';
    const playerName = (typeof entry?.playerName === 'string') ? entry.playerName.trim() : '';
    const key = playerId || playerName;
    if (!key) {
      return res.status(400).json({ success: false, error: 'Each players[] entry must include playerId or playerName' });
    }

    const player = findPlayerByIdOrName(state, key);
    if (!player) {
      missing.push(key);
      if (!ignoreMissingPlayers) {
        continue;
      }
      continue;
    }

    const passVal = parseOptionalBoolean(entry?.hasPassed);
    if (passVal !== undefined) {
      player.hasPassed = passVal;
    }

    if ('strategyCard' in (entry || {})) {
      const raw = entry?.strategyCard;
      if (raw === null || raw === undefined) {
        delete player.strategyCard;
      } else if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed) {
          delete player.strategyCard;
        } else {
          player.strategyCard = trimmed;
        }
      } else {
        return res.status(400).json({ success: false, error: 'strategyCard must be a string or null' });
      }
    }

    updated.push({ id: player.id ?? null, name: player.name ?? null });
  }

  if (missing.length > 0 && !ignoreMissingPlayers) {
    return res.status(400).json({
      success: false,
      error: 'One or more players not found in game state',
      missing,
      hint: 'Use POST /api/rooms/:roomCode/players to list current in-game player ids/names.'
    });
  }

  const speakerFromConvenience = (typeof req.body?.speaker === 'string') ? req.body.speaker.trim() : '';
  const speakerKey =
    (typeof req.body?.speakerPlayerId === 'string' && req.body.speakerPlayerId.trim())
      ? req.body.speakerPlayerId.trim()
      : (typeof req.body?.speakerPlayerName === 'string' && req.body.speakerPlayerName.trim())
        ? req.body.speakerPlayerName.trim()
        : speakerFromConvenience;

  if (speakerKey) {
    const speakerPlayer = findPlayerByIdOrName(state, speakerKey);
    if (!speakerPlayer) {
      return res.status(400).json({
        success: false,
        error: 'speaker player not found in game state',
        speaker: speakerKey,
      });
    }
    state.speakerPlayerId = speakerPlayer.id;
  }

  if (clearTurnTimer) {
    state.currentTurnStartTime = null;
  }

  state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state) || null;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({
      success: true,
      kind: 'legacy',
      updatedPlayers: updated,
      missingPlayers: missing,
      speakerPlayerId: state.speakerPlayerId ?? null,
      activePlayerId: state.activePlayerId ?? null,
    });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({
    success: true,
    kind: 'supabase',
    roomId: ctx.roomId,
    updatedPlayers: updated,
    missingPlayers: missing,
    speakerPlayerId: state.speakerPlayerId ?? null,
    activePlayerId: state.activePlayerId ?? null,
  });
}));

// Update lobby-facing player fields (faction/color/isReady/isHost).
// Designed for remote controllers / scripts.
// Body: { playerId?: string, playerName?: string, faction?: string, color?: string, isReady?: boolean, isHost?: boolean }
app.post('/api/rooms/:roomCode/players/update', asyncRoute(async (req, res) => {
  const roomCode = String(req.params.roomCode || '').toUpperCase();
  const { playerId, playerName, faction, color, isReady, isHost } = req.body || {};

  const rawPlayerId = (typeof playerId === 'string') ? playerId.trim() : '';
  const rawPlayerName = (typeof playerName === 'string') ? playerName.trim() : '';
  const lookupKey = rawPlayerId || rawPlayerName;
  if (!lookupKey) {
    return res.status(400).json({ success: false, error: 'playerId or playerName must be provided' });
  }

  const patch = {};
  if (faction !== undefined) {
    if (typeof faction !== 'string') return res.status(400).json({ success: false, error: 'faction must be a string' });
    patch.faction = faction;
  }
  if (color !== undefined) {
    if (typeof color !== 'string') return res.status(400).json({ success: false, error: 'color must be a string' });
    patch.color = color;
  }

  const readyVal = parseOptionalBoolean(isReady);
  const hostVal = parseOptionalBoolean(isHost);

  // LEGACY rooms: update in-memory lobby + (if present) game state.
  const legacyRoom = rooms.get(roomCode);
  if (legacyRoom) {
    const legacyPlayer = (legacyRoom.players || []).find((p) => p?.id === lookupKey) || (legacyRoom.players || []).find((p) => p?.name === lookupKey);
    if (!legacyPlayer) {
      return res.status(404).json({ success: false, error: 'Player not found in legacy room', kind: 'legacy', roomCode });
    }

    if ('faction' in patch) legacyPlayer.faction = patch.faction;
    if ('color' in patch) legacyPlayer.color = patch.color;
    if (readyVal !== undefined) legacyPlayer.isReady = readyVal;
    if (hostVal !== undefined) legacyPlayer.isHost = hostVal;

    // Keep game state (if initialized) consistent.
    if (legacyRoom.gameState && typeof legacyRoom.gameState === 'object') {
      const state = legacyRoom.gameState;
      const statePlayer = Array.isArray(state.players)
        ? (state.players.find((p) => p?.id === legacyPlayer.id) || state.players.find((p) => p?.name === legacyPlayer.name))
        : null;
      if (statePlayer) {
        if ('faction' in patch) statePlayer.faction = patch.faction;
        if ('color' in patch) statePlayer.color = patch.color;
        if (readyVal !== undefined) statePlayer.isReady = readyVal;
        if (hostVal !== undefined) statePlayer.isHost = hostVal;
      }

      broadcastGameState(roomCode, state);
    }

    // Also broadcast a lobby-style player update to WS listeners.
    broadcastToRoom(roomCode, {
      type: 'PLAYER_UPDATED',
      player: legacyPlayer,
      players: legacyRoom.players,
    });

    return res.json({ success: true, kind: 'legacy', roomCode, playerId: legacyPlayer.id });
  }

  // SUPABASE rooms: update players table (requires server-side admin config).
  const sb = ensureSupabaseAdmin(res);
  if (!sb) return;

  const roomId = await resolveSupabaseRoomIdByCode(roomCode, sb);
  if (!roomId) {
    return res.status(404).json({ success: false, error: 'Room not found', kind: 'supabase', roomCode });
  }

  let effectivePlayerId = rawPlayerId;
  if (!effectivePlayerId && rawPlayerName) {
    const { data: idRows, error: idErr } = await sb
      .from('players')
      .select('id')
      .eq('room_id', roomId)
      .eq('name', rawPlayerName);

    if (idErr) {
      return res.status(500).json({ success: false, error: idErr.message || 'Failed to resolve playerName', kind: 'supabase', roomCode, roomId });
    }

    if (!Array.isArray(idRows) || idRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Player not found in Supabase room', kind: 'supabase', roomCode, roomId });
    }

    if (idRows.length > 1) {
      return res.status(400).json({
        success: false,
        error: 'Multiple players share this name; use playerId instead',
        kind: 'supabase',
        roomCode,
        roomId,
      });
    }

    effectivePlayerId = String(idRows[0]?.id || '').trim();
  }

  if (!effectivePlayerId) {
    return res.status(400).json({ success: false, error: 'playerId or playerName must be provided', kind: 'supabase', roomCode, roomId });
  }

  const supabasePatch = {};
  if ('faction' in patch) supabasePatch.faction = patch.faction;
  if ('color' in patch) supabasePatch.color = patch.color;
  if (readyVal !== undefined) supabasePatch.is_ready = readyVal;
  if (hostVal !== undefined) supabasePatch.is_host = hostVal;

  if (Object.keys(supabasePatch).length === 0) {
    return res.status(400).json({ success: false, error: 'No fields to update' });
  }

  const { data: updatedPlayers, error: updateErr } = await sb
    .from('players')
    .update(supabasePatch)
    .eq('room_id', roomId)
    .eq('id', effectivePlayerId)
    .select('id');

  if (updateErr) {
    return res.status(500).json({ success: false, error: updateErr.message || 'Failed to update player', kind: 'supabase', roomCode, roomId });
  }

  const updated = Array.isArray(updatedPlayers) && updatedPlayers.length > 0;
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Player not found in Supabase room', kind: 'supabase', roomCode, roomId });
  }

  // Best-effort: if a game state exists, update it too so controller endpoints stay consistent.
  const existingState = await loadSupabaseGameState(roomId, sb);
  if (existingState.state && typeof existingState.state === 'object' && Array.isArray(existingState.state.players)) {
    const state = existingState.state;
    const statePlayer = findPlayerByIdOrName(state, effectivePlayerId) || (rawPlayerName ? findPlayerByIdOrName(state, rawPlayerName) : null);
    if (statePlayer) {
      if ('faction' in patch) statePlayer.faction = patch.faction;
      if ('color' in patch) statePlayer.color = patch.color;
      if (readyVal !== undefined) statePlayer.isReady = readyVal;
      if (hostVal !== undefined) statePlayer.isHost = hostVal;
      await saveSupabaseGameState(roomId, state, sb);
    }
  }

  // Keep registry warm for discovery endpoints.
  const now = Date.now();
  const prev = registeredRooms.get(roomCode);
  registeredRooms.set(roomCode, {
    code: roomCode,
    source: prev?.source || 'supabase',
    roomId,
    registeredAt: prev?.registeredAt ?? now,
    lastSeenAt: now,
  });

  return res.json({ success: true, kind: 'supabase', roomCode, roomId, playerId: effectivePlayerId });
}));

// Set speaker (playerId)
app.post('/api/rooms/:roomCode/speaker/set', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId } = req.body || {};
  if (!playerId || typeof playerId !== 'string') {
    return res.status(400).json({ success: false, error: 'playerId must be provided' });
  }

  const player = findPlayerByIdOrName(state, playerId);
  if (!player) {
    return res.status(400).json({
      success: false,
      error: 'playerId not found in game state',
      hint: 'Use the player UUID. (For debugging, this endpoint also accepts an exact player name if it matches a player in the game state.)'
    });
  }

  state.speakerPlayerId = player.id;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Unset speaker
app.post('/api/rooms/:roomCode/speaker/unset', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  state.speakerPlayerId = null;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Set strategy (playerId + strategyId)
app.post('/api/rooms/:roomCode/strategy/set', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId, strategyId, strategyCard } = req.body || {};
  if (!playerId || typeof playerId !== 'string') {
    return res.status(400).json({ success: false, error: 'playerId must be provided' });
  }

  const cardValue = (typeof strategyCard === 'string' && strategyCard.trim() !== '')
    ? strategyCard
    : (typeof strategyId === 'string' ? strategyId : null);

  if (!cardValue || cardValue.trim() === '') {
    return res.status(400).json({ success: false, error: 'strategyId or strategyCard must be provided' });
  }

  const player = findPlayerByIdOrName(state, playerId);
  if (!player) {
    return res.status(400).json({ success: false, error: 'playerId not found in game state' });
  }

  player.strategyCard = cardValue;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Unset strategy (playerId)
app.post('/api/rooms/:roomCode/strategy/unset', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId } = req.body || {};
  if (!playerId || typeof playerId !== 'string') {
    return res.status(400).json({ success: false, error: 'playerId must be provided' });
  }

  const player = findPlayerByIdOrName(state, playerId);
  if (!player) {
    return res.status(400).json({ success: false, error: 'playerId not found in game state' });
  }

  delete player.strategyCard;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// End turn (playerId must be active player)
app.post('/api/rooms/:roomCode/turn/end', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId } = req.body || {};
  if (!playerId || typeof playerId !== 'string') {
    return res.status(400).json({ success: false, error: 'playerId must be provided' });
  }

  const player = findPlayerByIdOrName(state, playerId);
  if (!player) {
    return res.status(400).json({ success: false, error: 'playerId not found in game state' });
  }

  const activePlayerId = resolveActivePlayerId(state);
  if (!activePlayerId) {
    return res.status(400).json({ success: false, error: 'Unable to resolve active player' });
  }
  if (player.id !== activePlayerId) {
    return res.status(400).json({ success: false, error: 'Only the active player can end the turn' });
  }

  // If a turn was running, record timing stats.
  applyEndOfTurnTiming(state, player.id, Date.now());

  state.currentTurnStartTime = null;
  state.currentPlayerIndex = advanceToNextPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state);

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Pass (playerId must be active player)
app.post('/api/rooms/:roomCode/pass', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId } = req.body || {};
  if (!playerId || typeof playerId !== 'string') {
    return res.status(400).json({ success: false, error: 'playerId must be provided' });
  }

  const player = findPlayerByIdOrName(state, playerId);
  if (!player) {
    return res.status(400).json({ success: false, error: 'playerId not found in game state' });
  }

  const activePlayerId = resolveActivePlayerId(state);
  if (!activePlayerId) {
    return res.status(400).json({ success: false, error: 'Unable to resolve active player' });
  }
  if (player.id !== activePlayerId) {
    return res.status(400).json({ success: false, error: 'Only the active player can pass' });
  }

  player.hasPassed = true;

  // If a turn was running, record timing stats.
  applyEndOfTurnTiming(state, player.id, Date.now());

  state.currentTurnStartTime = null;
  state.currentPlayerIndex = advanceToNextPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state);

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Un-pass (unset hasPassed) for a player.
// Body: { playerId?: string, playerName?: string }
app.post('/api/rooms/:roomCode/pass/unset', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const { playerId, playerName } = req.body || {};
  const key = (typeof playerId === 'string' && playerId.trim())
    ? playerId.trim()
    : (typeof playerName === 'string' ? playerName.trim() : '');
  if (!key) {
    return res.status(400).json({ success: false, error: 'playerId or playerName must be provided' });
  }

  const player = findPlayerByIdOrName(state, key);
  if (!player) {
    return res.status(400).json({ success: false, error: 'playerId not found in game state' });
  }

  player.hasPassed = false;
  state.activePlayerId = resolveActivePlayerId(state);

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({ success: true });
}));

// Bulk set hasPassed for ALL players (desync recovery).
// Body: { hasPassed?: boolean, clearTurnTimer?: boolean }
// Defaults: hasPassed=false, clearTurnTimer=false
app.post('/api/rooms/:roomCode/pass/set-all', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const requestedHasPassed = parseOptionalBoolean(req.body?.hasPassed);
  const hasPassed = requestedHasPassed ?? false;
  const requestedClearTurnTimer = parseOptionalBoolean(req.body?.clearTurnTimer);
  const clearTurnTimer = requestedClearTurnTimer ?? false;

  if (!Array.isArray(state.players) || state.players.length === 0) {
    return res.status(400).json({ success: false, error: 'No players in game state' });
  }

  state.players.forEach((p) => {
    if (!p || typeof p !== 'object') return;
    p.hasPassed = hasPassed;
  });

  if (clearTurnTimer) {
    state.currentTurnStartTime = null;
  }

  state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state) || null;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({
      success: true,
      kind: 'legacy',
      hasPassed,
      clearTurnTimer,
      activePlayerId: state.activePlayerId,
      currentPlayerIndex: state.currentPlayerIndex,
      players: state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) })),
    });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({
    success: true,
    kind: 'supabase',
    hasPassed,
    clearTurnTimer,
    activePlayerId: state.activePlayerId,
    currentPlayerIndex: state.currentPlayerIndex,
    players: state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) })),
  });
}));

// Alias: reset ALL players to hasPassed=false (desync recovery).
// Body: { clearTurnTimer?: boolean }
app.post('/api/rooms/:roomCode/reset-all', asyncRoute(async (req, res) => {
  const ctx = await getRoomActionContext(req, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const requestedClearTurnTimer = parseOptionalBoolean(req.body?.clearTurnTimer);
  const clearTurnTimer = requestedClearTurnTimer ?? false;

  if (!Array.isArray(state.players) || state.players.length === 0) {
    return res.status(400).json({ success: false, error: 'No players in game state' });
  }

  state.players.forEach((p) => {
    if (!p || typeof p !== 'object') return;
    p.hasPassed = false;
  });

  if (clearTurnTimer) {
    state.currentTurnStartTime = null;
  }

  state.currentPlayerIndex = pickBestCurrentPlayerIndex(state);
  state.activePlayerId = resolveActivePlayerId(state) || null;

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({
      success: true,
      kind: 'legacy',
      hasPassed: false,
      clearTurnTimer,
      activePlayerId: state.activePlayerId,
      currentPlayerIndex: state.currentPlayerIndex,
      players: state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) })),
    });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });
  return res.json({
    success: true,
    kind: 'supabase',
    hasPassed: false,
    clearTurnTimer,
    activePlayerId: state.activePlayerId,
    currentPlayerIndex: state.currentPlayerIndex,
    players: state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) })),
  });
}));

// Global error handler (must be registered after routes)
app.use((err, req, res, next) => {
  // Express JSON body parse errors come through here as SyntaxError
  // (often caused by sending escaped JSON like: {\"roomCode\":\"ABC123\"}).
  const isBodyParseError =
    (err && typeof err === 'object' && err.type === 'entity.parse.failed') ||
    (err instanceof SyntaxError && 'body' in err);

  if (isBodyParseError) {
    console.warn('[HTTP] Invalid JSON body:', err?.message || err);
    if (res.headersSent) return next(err);
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON body',
      hint: 'Send raw JSON with Content-Type: application/json. Example body: {"roomCode":"ABC123","playerName":"Alice"}',
    });
  }

  console.error('[HTTP ERROR]', err);
  if (res.headersSent) return next(err);
  return res.status(500).json({
    success: false,
    error: 'Internal server error',
    requestId: req.headers['x-request-id'] || undefined,
  });
});

// WebSocket server (multiplayer) - mounted on /ws path
const wss = new WebSocketServer({ 
  server: httpServer,
  path: '/ws'
});

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      handleWebSocketMessage(ws, data);
    } catch (error) {
      console.error('[WS] Error parsing message:', error);
    }
  });
  
  ws.on('close', () => {
    const connection = connections.get(ws);
    if (connection) {
      console.log(`[WS] Client disconnected from room ${connection.roomCode}`);
      connections.delete(ws);
    }
  });
});

function handleWebSocketMessage(ws, data) {
  const { type, roomCode, playerId, payload } = data;
  
  switch (type) {
    case 'REGISTER':
      // Register this connection to a room
      connections.set(ws, { roomCode: roomCode.toUpperCase(), playerId });
      console.log(`[WS] Registered player ${playerId} in room ${roomCode}`);
      
      // Send current room state
      const room = rooms.get(roomCode.toUpperCase());
      if (room) {
        ws.send(JSON.stringify({
          type: 'ROOM_STATE',
          room,
        }));
      }
      break;
      
    case 'UPDATE_GAME_STATE':
      // Host updates game state
      const updateRoom = rooms.get(roomCode.toUpperCase());
      if (updateRoom) {
        updateRoom.gameState = payload;
        broadcastToRoom(roomCode.toUpperCase(), {
          type: 'GAME_STATE_UPDATED',
          gameState: payload,
        });
      }
      break;
      
    case 'PLAYER_ACTION':
      // Player performs an action (end turn, etc.)
      broadcastToRoom(roomCode.toUpperCase(), {
        type: 'PLAYER_ACTION',
        playerId,
        action: payload,
      }, ws);
      break;
      
    case 'SELECT_FACTION':
      // Player selects their faction
      const factionRoom = rooms.get(roomCode.toUpperCase());
      if (factionRoom) {
        const player = factionRoom.players.find(p => p.id === playerId);
        if (player) {
          player.faction = payload.faction;
          player.color = payload.color;
          player.isReady = true;
          
          broadcastToRoom(roomCode.toUpperCase(), {
            type: 'PLAYER_UPDATED',
            player,
            players: factionRoom.players,
          });
        }
      }
      break;
  }
}

function broadcastToRoom(roomCode, message, exclude = null) {
  connections.forEach((connection, ws) => {
    if (connection.roomCode === roomCode && ws !== exclude) {
      ws.send(JSON.stringify(message));
    }
  });
}

// ============================================================================
// HARDWARE BRIDGE ENDPOINTS
// ============================================================================

// Store connected hardware bridge WebSocket clients
const hardwareClients = new Set();

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// Diagnostics: verify server-side Supabase admin configuration (safe: no secrets).
// Useful for debugging Railway env var wiring and ensuring you're hitting the latest deployment.
app.get('/api/diagnostics/supabase-admin', (req, res) => {
  const configError = getSupabaseAdminConfigError();
  const hasUrl = Boolean((process.env.SUPABASE_URL || '').trim());
  const hasServiceRoleKey = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());
  const clientReady = Boolean(getSupabaseAdminClient());

  // Do not return raw secrets; URL is not secret but we still avoid returning full value.
  let urlHost = null;
  try {
    const raw = (process.env.SUPABASE_URL || '').trim();
    if (raw) urlHost = new URL(raw).host;
  } catch {
    urlHost = null;
  }

  res.json({
    ok: clientReady,
    configError: configError || null,
    hasUrl,
    hasServiceRoleKey,
    urlHost,
    nodeEnv: process.env.NODE_ENV || null,
    serverTime: new Date().toISOString(),
    railway: {
      serviceId: process.env.RAILWAY_SERVICE_ID || null,
      environmentId: process.env.RAILWAY_ENVIRONMENT_ID || null,
      deploymentId: process.env.RAILWAY_DEPLOYMENT_ID || null,
      gitCommitSha: process.env.RAILWAY_GIT_COMMIT_SHA || null,
    },
  });
});

function requireDiagnosticsAuth(req, res) {
  const token = (process.env.DIAGNOSTICS_TOKEN || '').trim();

  // In non-production, allow access without a token.
  if (process.env.NODE_ENV !== 'production' && !token) return true;

  if (!token) {
    res.status(403).json({
      ok: false,
      error: 'Diagnostics token not configured',
      hint: 'Set DIAGNOSTICS_TOKEN in Railway and pass it as the x-diagnostics-token header.'
    });
    return false;
  }

  const provided = String(req.headers['x-diagnostics-token'] || '').trim();
  if (!provided || provided !== token) {
    res.status(403).json({ ok: false, error: 'Forbidden' });
    return false;
  }

  return true;
}

// Metrics: lightweight server telemetry (token-guarded in production)
app.get('/api/metrics', (req, res) => {
  if (!requireDiagnosticsAuth(req, res)) return;

  const now = Date.now();
  const uptimeSeconds = Math.max(0, Math.floor((now - metrics.startedAtMs) / 1000));
  const avgLatencyMs = metrics.responsesTotal > 0 ? metrics.latencyMsTotal / metrics.responsesTotal : 0;

  res.json({
    ok: true,
    serverTime: new Date().toISOString(),
    nodeEnv: process.env.NODE_ENV || null,
    railway: {
      deploymentId: process.env.RAILWAY_DEPLOYMENT_ID || null,
      gitCommitSha: process.env.RAILWAY_GIT_COMMIT_SHA || null,
    },
    uptimeSeconds,
    requestsTotal: metrics.requestsTotal,
    responsesTotal: metrics.responsesTotal,
    errors5xxTotal: metrics.errors5xxTotal,
    responsesByStatus: metrics.responsesByStatus,
    latencyMs: {
      avg: avgLatencyMs,
      max: metrics.latencyMsMax,
      p50: percentile(metrics.latencyMsRecent, 50),
      p95: percentile(metrics.latencyMsRecent, 95),
      recentWindowSize: metrics.latencyMsRecent.length,
    },
    routes: metrics.routes,
  });
});

async function getRoomDebugContext(roomCode, res) {
  const code = String(roomCode || '').toUpperCase();
  if (!code) return { error: 'roomCode is required' };

  const legacyRoom = rooms.get(code);
  if (legacyRoom) {
    const state = legacyRoom.gameState || null;
    return {
      kind: 'legacy',
      roomCode: code,
      roomId: legacyRoom.id || null,
      hasGameState: Boolean(state),
      players: Array.isArray(state?.players)
        ? state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) }))
        : [],
      activePlayerId: state ? resolveActivePlayerId(state) : null,
      speakerPlayerId: state?.speakerPlayerId ?? null,
      currentPhase: state?.currentPhase ?? null,
      currentPlayerIndex: typeof state?.currentPlayerIndex === 'number' ? state.currentPlayerIndex : null,
    };
  }

  const sb = ensureSupabaseAdmin(res);
  if (!sb) return null;

  const roomId = await resolveSupabaseRoomIdByCode(code, sb);
  const reg = registeredRooms.get(code) || null;
  if (!roomId) {
    return { kind: 'supabase', roomCode: code, roomId: null, registered: Boolean(reg), error: 'Room not found' };
  }

  const { state, error } = await loadSupabaseGameState(roomId, sb);
  const players = Array.isArray(state?.players)
    ? state.players.map((p) => ({ id: p?.id ?? null, name: p?.name ?? null, hasPassed: Boolean(p?.hasPassed) }))
    : [];

  return {
    kind: 'supabase',
    roomCode: code,
    roomId,
    registered: Boolean(reg),
    stateError: error || null,
    hasGameState: Boolean(state && typeof state === 'object'),
    players,
    activePlayerId: state ? resolveActivePlayerId(state) : null,
    speakerPlayerId: state?.speakerPlayerId ?? null,
    currentPhase: state?.currentPhase ?? null,
    currentPlayerIndex: typeof state?.currentPlayerIndex === 'number' ? state.currentPlayerIndex : null,
  };
}

// Inspect a room's current state summary (safe; no full state_json payload)
app.get('/api/diagnostics/rooms/:roomCode', asyncRoute(async (req, res) => {
  if (!requireDiagnosticsAuth(req, res)) return;
  const ctx = await getRoomDebugContext(req.params.roomCode, res);
  if (!ctx) return;
  if (ctx.error === 'Room not found') return res.status(404).json(ctx);
  return res.json(ctx);
}));

// Simulate controller actions against the room action logic.
// Body: { action: 'speaker/set'|'speaker/unset'|'turn/end'|'pass'|'strategy/set'|'strategy/unset', playerId?: string, strategyCard?: string, dryRun?: boolean }
app.post('/api/diagnostics/rooms/:roomCode/simulate', asyncRoute(async (req, res) => {
  if (!requireDiagnosticsAuth(req, res)) return;

  const action = String(req.body?.action || '').trim();
  const dryRun = Boolean(req.body?.dryRun);
  const roomCode = req.params.roomCode.toUpperCase();

  const ctx = await getRoomActionContext({ ...req, params: { ...req.params, roomCode } }, res);
  if (!ctx) return;

  const state = ctx.kind === 'legacy' ? requireGameState(ctx.room, res) : ctx.state;
  if (!state) return;

  const playerIdRaw = req.body?.playerId;
  const player = (typeof playerIdRaw === 'string') ? findPlayerByIdOrName(state, playerIdRaw) : null;

  switch (action) {
    case 'speaker/set': {
      if (!player) return res.status(400).json({ success: false, error: 'playerId must be provided and match a player' });
      state.speakerPlayerId = player.id;
      break;
    }
    case 'speaker/unset': {
      state.speakerPlayerId = null;
      break;
    }
    case 'strategy/set': {
      if (!player) return res.status(400).json({ success: false, error: 'playerId must be provided and match a player' });
      const card = String(req.body?.strategyCard || '').trim();
      if (!card) return res.status(400).json({ success: false, error: 'strategyCard must be provided' });
      player.strategyCard = card;
      break;
    }
    case 'strategy/unset': {
      if (!player) return res.status(400).json({ success: false, error: 'playerId must be provided and match a player' });
      delete player.strategyCard;
      break;
    }
    case 'turn/end': {
      if (!player) return res.status(400).json({ success: false, error: 'playerId must be provided and match a player' });
      const activePlayerId = resolveActivePlayerId(state);
      if (!activePlayerId) return res.status(400).json({ success: false, error: 'Unable to resolve active player' });
      if (player.id !== activePlayerId) return res.status(400).json({ success: false, error: 'Only the active player can end the turn' });
      state.currentTurnStartTime = null;
      state.currentPlayerIndex = advanceToNextPlayerIndex(state);
      state.activePlayerId = resolveActivePlayerId(state);
      break;
    }
    case 'pass': {
      if (!player) return res.status(400).json({ success: false, error: 'playerId must be provided and match a player' });
      const activePlayerId = resolveActivePlayerId(state);
      if (!activePlayerId) return res.status(400).json({ success: false, error: 'Unable to resolve active player' });
      if (player.id !== activePlayerId) return res.status(400).json({ success: false, error: 'Only the active player can pass' });
      player.hasPassed = true;
      state.currentTurnStartTime = null;
      state.currentPlayerIndex = advanceToNextPlayerIndex(state);
      state.activePlayerId = resolveActivePlayerId(state);
      break;
    }
    default:
      return res.status(400).json({
        success: false,
        error: 'Invalid action',
        allowed: ['speaker/set', 'speaker/unset', 'strategy/set', 'strategy/unset', 'turn/end', 'pass'],
      });
  }

  if (dryRun) {
    return res.json({ success: true, dryRun: true, roomCode, kind: ctx.kind });
  }

  if (ctx.kind === 'legacy') {
    broadcastGameState(ctx.room.code, state);
    return res.json({ success: true, roomCode, kind: 'legacy' });
  }

  const saved = await saveSupabaseGameState(ctx.roomId, state, ctx.sb);
  if (!saved.ok) return res.status(500).json({ success: false, error: saved.error || 'Failed to update game state' });

  return res.json({ success: true, roomCode, kind: 'supabase', roomId: ctx.roomId });
}));

// Register controller bindings (called by host UI)
app.post('/api/register-controller', (req, res) => {
  const { controllerId, playerBindings } = req.body;

  if (!controllerId || typeof controllerId !== 'string') {
    return res.status(400).json({ error: 'controllerId must be a non-empty string' });
  }

  if (!playerBindings || typeof playerBindings !== 'object') {
    return res.status(400).json({ error: 'playerBindings must be an object' });
  }

  // Store the bindings
  controllerBindings.set(controllerId, playerBindings);
  
  console.log(`[HARDWARE] Registered controller ${controllerId}:`, playerBindings);

  // Broadcast to hardware clients
  broadcastToHardwareClients({
    type: 'CONTROLLER_BOUND',
    controllerId,
    playerBindings,
    timestamp: Date.now(),
  });

  res.json({ ok: true, controllerId, playerBindings });
});

// Receive button presses from nRF app
app.post('/api/button', (req, res) => {
  const { controllerId, playerSlot, action, timestamp } = req.body;

  if (!controllerId) {
    return res.status(400).json({ error: 'controllerId is required' });
  }

  if (playerSlot === undefined || playerSlot === null) {
    return res.status(400).json({ error: 'playerSlot is required' });
  }

  if (!action) {
    return res.status(400).json({ error: 'action is required' });
  }

  // Look up player bindings for this controller
  const playerBindings = controllerBindings.get(controllerId) || {};
  const playerId = playerBindings[playerSlot] || null;

  console.log(`[HARDWARE] Button press: controller=${controllerId}, slot=${playerSlot}, action=${action}, player=${playerId}`);

  // Broadcast to all hardware bridge clients
  broadcastToHardwareClients({
    type: action, // e.g. "ADVANCE_TURN" or "PASS"
    controllerId,
    playerSlot,
    playerId,
    timestamp: timestamp || Date.now(),
  });

  res.json({ ok: true });
});

// Debug endpoint - view all bindings
app.get('/api/bindings', (req, res) => {
  const bindings = {};
  controllerBindings.forEach((value, key) => {
    bindings[key] = value;
  });
  res.json({ bindings, count: controllerBindings.size });
});

// Broadcast message to all hardware bridge WebSocket clients
function broadcastToHardwareClients(message) {
  const messageStr = JSON.stringify(message);
  let sent = 0;
  
  hardwareClients.forEach((ws) => {
    if (ws.readyState === 1) { // WebSocket.OPEN
      ws.send(messageStr);
      sent++;
    }
  });
  
  console.log(`[HARDWARE WS] Broadcast to ${sent} clients:`, message.type);
}

// ============================================================================
// HARDWARE BRIDGE WEBSOCKET SERVER (on /hardware-ws path)
// ============================================================================

const hardwareWss = new WebSocketServer({ 
  server: httpServer,
  path: '/hardware-ws'
});

hardwareWss.on('connection', (ws) => {
  console.log('[HARDWARE WS] Client connected');
  hardwareClients.add(ws);

  // Send hello message
  ws.send(JSON.stringify({ type: 'HELLO', message: 'Hardware bridge connected', timestamp: Date.now() }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      console.log('[HARDWARE WS] Received:', data);
      
      // Echo back for testing, or handle specific messages
      if (data.type === 'HELLO') {
        ws.send(JSON.stringify({ type: 'HELLO', message: 'PONG', timestamp: Date.now() }));
      }
    } catch (error) {
      console.error('[HARDWARE WS] Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    console.log('[HARDWARE WS] Client disconnected');
    hardwareClients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('[HARDWARE WS] WebSocket error:', error);
    hardwareClients.delete(ws);
  });
});

// ============================================================================
// START SERVERS
// ============================================================================

// Start HTTP server
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[HTTP] Server running on http://localhost:${PORT}`);
  console.log(`[WS] WebSocket server running on ws://localhost:${PORT}/ws`);
  console.log(`[HARDWARE WS] Hardware bridge WebSocket running on ws://localhost:${PORT}/hardware-ws`);
  console.log(`[HARDWARE API] Hardware REST endpoints available on http://localhost:${PORT}`);
  console.log('');
  console.log('💡 For networked access, players can connect to:');
  console.log(`   Multiplayer WS: ws://<YOUR-IP>:${PORT}/ws`);
  console.log(`   Hardware WS: ws://<YOUR-IP>:${PORT}/hardware-ws`);
  console.log(`   Hardware API: http://<YOUR-IP>:${PORT}`);
  console.log('');
  console.log('Ready for multiplayer connections! 🎮');
  console.log('Ready for hardware controllers! 🕹️');
});

// Cleanup old rooms every hour
const hourMs = 60 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  
  rooms.forEach((room, code) => {
    if (now - room.createdAt > hourMs * 4) { // 4 hours
      rooms.delete(code);
      console.log(`[CLEANUP] Removed old room ${code}`);
    }
  });

  registeredRooms.forEach((room, code) => {
    const last = room.lastSeenAt || room.registeredAt || 0;
    if (last && now - last > hourMs * 4) { // 4 hours
      registeredRooms.delete(code);
      console.log(`[CLEANUP] Removed registered room ${code}`);
    }
  });
}, hourMs);

// Final JSON 404 handler (so bad routes show up clearly)
app.use((req, res) => {
  res.status(404).json({ error: 'Not found', path: req.originalUrl });
});
