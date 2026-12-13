import { describe, expect, it } from 'vitest';
import { createApi, routePath, type ApiDeps, type BindingRow, type Json, type PlayerRow, type RoomRow } from '../../supabase/functions/ti4-api/api.ts';

function fakeDeps(overrides: Partial<ApiDeps> = {}) {
  const rooms: RoomRow[] = [{ id: 'room-1', code: 'ABC234', status: 'in-progress', max_players: 8, created_at: new Date().toISOString() }];
  const players: Array<PlayerRow & { room_id: string }> = [
    { id: 'h0', room_id: 'room-1', name: 'Host', is_host: true },
    { id: 'p1', room_id: 'room-1', name: 'Alice' },
    { id: 'p2', room_id: 'room-1', name: 'Bob' },
  ];
  const states = new Map<string, Json>();
  const bindings = new Map<string, BindingRow>();
  const sent: Array<{ topic: string; event: string; payload: Json }> = [];
  const deps: ApiDeps = {
    configError: null,
    supabaseUrlHost: 'example.supabase.co',
    diagnosticsToken: null,
    now: () => 1_000_000,
    findRoomByCode: async (code) => rooms.find((r) => r.code === code) ?? null,
    listOpenRooms: async () => rooms,
    createRoom: async (code) => {
      const r = { id: `room-${rooms.length + 1}`, code };
      rooms.push(r);
      return r;
    },
    listPlayers: async (roomId) => players.filter((p) => p.room_id === roomId),
    insertPlayer: async (row) => void players.push(row),
    updatePlayer: async (roomId, id, patch) => {
      const p = players.find((x) => x.room_id === roomId && x.id === id);
      if (p) Object.assign(p, patch);
      return p ? 1 : 0;
    },
    loadState: async (roomId) => (states.has(roomId) ? structuredClone(states.get(roomId)!) : null),
    saveState: async (roomId, s) => void states.set(roomId, structuredClone(s)),
    getBinding: async (id) => bindings.get(id) ?? null,
    saveBinding: async (row) => void bindings.set(row.controller_id, row),
    listBindings: async () => [...bindings.values()],
    broadcast: async (topic, event, payload) => {
      sent.push({ topic, event, payload });
      return 202;
    },
    ...overrides,
  };
  return { deps, rooms, players, states, sent, api: createApi(deps) };
}

const BASE = 'https://x.supabase.co/functions/v1/ti4-api';
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => new Request(BASE + path);

describe('legacy REST API (ti4-api edge function)', () => {
  it('strips the function prefix from paths', () => {
    expect(routePath('/functions/v1/ti4-api/api/button')).toBe('/api/button');
    expect(routePath('/ti4-api/api/rooms/ABC234/')).toBe('/api/rooms/ABC234');
    expect(routePath('/ti4-api')).toBe('/');
    expect(routePath('/api/button')).toBe('/api/button');
  });

  it('relays /api/button to the table broadcast channel', async () => {
    const { api, sent } = fakeDeps();
    const res = await api(post('/api/button', { controllerId: 'c1', playerSlot: 1, action: 'pass', tableCode: 'Table-K3M9' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].topic).toBe('ti4-controllers:table-k3m9');
    expect(sent[0].event).toBe('button');
    expect(sent[0].payload).toMatchObject({ controllerId: 'c1', playerSlot: 1, action: 'PASS' });
  });

  it('takes the table code from ?table= or a registered controller', async () => {
    const { api, sent } = fakeDeps();
    expect((await api(post('/api/button?table=t-1', { controllerId: 'c1', playerSlot: 0, action: 'ADVANCE_TURN' }))).status).toBe(200);
    expect(sent[0].topic).toBe('ti4-controllers:t-1');

    const reg = await api(post('/api/register-controller', { controllerId: 'c2', playerBindings: { 0: 'p1' }, tableCode: 't-2' }));
    expect(await reg.json()).toEqual({ ok: true, controllerId: 'c2', playerBindings: { 0: 'p1' } });
    expect((await api(post('/api/button', { controllerId: 'c2', playerSlot: 0, action: 'ADVANCE_TURN' }))).status).toBe(200);
    expect(sent[1].topic).toBe('ti4-controllers:t-2');
    expect(sent[1].payload.playerId).toBe('p1');

    const b = await (await api(get('/api/bindings'))).json();
    expect(b).toEqual({ bindings: { c2: { 0: 'p1' } }, count: 1 });
  });

  it('keeps the old /api/button validation errors', async () => {
    const { api } = fakeDeps();
    expect(await (await api(post('/api/button', { playerSlot: 0, action: 'X' }))).json()).toEqual({ error: 'controllerId is required' });
    expect(await (await api(post('/api/button', { controllerId: 'c', action: 'X' }))).json()).toEqual({ error: 'playerSlot is required' });
    expect(await (await api(post('/api/button', { controllerId: 'c', playerSlot: 0 }))).json()).toEqual({ error: 'action is required' });
    const noTable = await api(post('/api/button', { controllerId: 'c', playerSlot: 0, action: 'PASS' }));
    expect(noTable.status).toBe(400);
  });

  it('reports a Realtime failure as 502', async () => {
    const { api } = fakeDeps({ broadcast: async () => 401 });
    const res = await api(post('/api/button', { controllerId: 'c', playerSlot: 0, action: 'PASS', tableCode: 't' }));
    expect(res.status).toBe(502);
  });

  it('runs turns: players, speaker, end turn, pass, reset', async () => {
    const { api, states } = fakeDeps();
    const list = await (await api(get('/api/rooms/abc234/players'))).json();
    expect(list.players.map((p: Json) => p.name)).toEqual(['Alice', 'Bob']);
    expect(list.activePlayerId).toBe('p1');

    expect(await (await api(post('/api/rooms/ABC234/speaker/set', { playerId: 'Bob' }))).json()).toEqual({ success: true });
    expect(states.get('room-1')!.speakerPlayerId).toBe('p2');

    const wrong = await api(post('/api/rooms/ABC234/turn/end', { playerId: 'p2' }));
    expect(wrong.status).toBe(400);
    expect((await wrong.json()).error).toBe('Only the active player can end the turn');

    expect((await api(post('/api/rooms/ABC234/turn/end', { playerId: 'p1' }))).status).toBe(200);
    expect(states.get('room-1')!.activePlayerId).toBe('p2');

    expect((await api(post('/api/rooms/ABC234/pass', { playerId: 'p2' }))).status).toBe(200);
    const s = states.get('room-1') as { players: Json[] };
    expect(s.players[1].hasPassed).toBe(true);

    const reset = await (await api(post('/api/rooms/ABC234/reset-all', {}))).json();
    expect(reset.success).toBe(true);
    expect(reset.players.every((p: Json) => p.hasPassed === false)).toBe(true);
  });

  it('never gives the host a seat', async () => {
    const { api, states } = fakeDeps();
    // The fake room has a host row ("Host") plus Alice and Bob.
    const list = await (await api(get('/api/rooms/ABC234/players'))).json();
    expect(list.players.map((p: Json) => p.name)).toEqual(['Alice', 'Bob']);
    expect((states.get('room-1') as { players: Json[] }).players).toHaveLength(2);
  });

  it('removes a host seat from a state seeded by the old code', async () => {
    const { api, states } = fakeDeps();
    states.set('room-1', {
      players: [{ id: 'p1', name: 'Alice', isHost: true }, { id: 'p2', name: 'Bob', isHost: false }],
      currentPhase: 'Lobby',
      currentPlayerIndex: 0,
      speakerPlayerId: 'p1',
      turnOrder: [],
    });
    const list = await (await api(get('/api/rooms/ABC234/players'))).json();
    expect(list.players.map((p: Json) => p.name)).toEqual(['Bob']);
    expect(list.activePlayerId).toBe('p2');
    const saved = states.get('room-1') as Json & { players: Json[] };
    expect(saved.players).toHaveLength(1);
    expect(saved.speakerPlayerId).toBeNull();
  });

  it('stamps its writes so the host does not mistake them for its own echoes', async () => {
    const { api, states } = fakeDeps();
    states.set('room-1', {
      players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob' }],
      currentPhase: 'Lobby',
      currentPlayerIndex: 0,
      _sync: { client: 'host-tab', seq: 7 },
    });
    expect((await api(post('/api/rooms/ABC234/speaker/set', { playerId: 'p2' }))).status).toBe(200);
    expect((states.get('room-1') as { _sync: Json })._sync.client).toBe('ti4-api');
  });

  it('respects Action-phase turn order and skips passed players', async () => {
    const { api, states } = fakeDeps();
    states.set('room-1', {
      players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob', hasPassed: true }, { id: 'p3', name: 'Cy' }],
      currentPhase: 'Action',
      turnOrder: ['p1', 'p2', 'p3'],
      currentPlayerIndex: 0,
      currentTurnStartTime: 999_000,
    });
    expect((await api(post('/api/rooms/ABC234/turn/end', { playerId: 'p1' }))).status).toBe(200);
    const s = states.get('room-1') as Json & { players: Json[]; turns: Json[] };
    expect(s.activePlayerId).toBe('p3');
    expect(s.players[0].totalTurns).toBe(1);
    expect(s.turns[0].durationMs).toBe(1000);
  });

  it('sets and clears strategy cards, and batch-updates', async () => {
    const { api, states } = fakeDeps();
    expect((await api(post('/api/rooms/ABC234/strategy/set', { playerId: 'p1', strategyId: 'Leadership' }))).status).toBe(200);
    expect((states.get('room-1') as { players: Json[] }).players[0].strategyCard).toBe('Leadership');
    const upd = await (await api(post('/api/rooms/ABC234/state/update', {
      players: [{ playerName: 'Alice', strategyCard: null }, { playerId: 'nobody' }],
      ignoreMissingPlayers: true,
      speaker: 'Alice',
    }))).json();
    expect(upd).toMatchObject({ success: true, missingPlayers: ['nobody'], speakerPlayerId: 'p1' });
    expect((states.get('room-1') as { players: Json[] }).players[0].strategyCard).toBeUndefined();
  });

  it('creates, looks up and joins rooms in Supabase', async () => {
    const { api, players } = fakeDeps();
    const created = await (await api(post('/api/rooms/create'))).json();
    expect(created.roomCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(created.roomId).toBeTruthy();

    const info = await (await api(get('/api/rooms?roomcode=abc234'))).json();
    expect(info).toMatchObject({ code: 'ABC234', registered: true, source: 'supabase', roomId: 'room-1' });
    expect((await api(get('/api/rooms/ZZZZZZ'))).status).toBe(404);

    const joined = await (await api(post('/api/rooms/join', { roomCode: 'abc234', playerName: 'Cy' }))).json();
    expect(joined).toMatchObject({ success: true, kind: 'supabase', roomId: 'room-1' });
    expect(players.some((p) => p.name === 'Cy')).toBe(true);
    const again = await (await api(post('/api/rooms/join', { roomCode: 'ABC234', playerName: 'Alice' }))).json();
    expect(again.playerId).toBe('p1');
  });

  it('guards diagnostics and returns JSON 404s and parse errors', async () => {
    const { api } = fakeDeps();
    expect((await api(get('/api/metrics'))).status).toBe(403);
    expect((await api(get('/nope'))).status).toBe(404);
    const bad = await api(new Request(BASE + '/api/button', { method: 'POST', body: '{bad' }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe('Invalid JSON body');
    expect((await (await api(get('/health'))).json()).status).toBe('ok');
  });
});
