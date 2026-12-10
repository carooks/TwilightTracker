// Supabase Edge Function "ti4-api": the old Railway REST API for controllers.
// Deploy with JWT verification OFF (controllers send no Supabase key):
//   supabase functions deploy ti4-api --no-verify-jwt
// Base URL: https://<project-ref>.supabase.co/functions/v1/ti4-api
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase; nothing
// to configure. Optional secret DIAGNOSTICS_TOKEN unlocks /api/diagnostics/*.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createApi, type ApiDeps, type BindingRow, type Json, type PlayerRow, type RoomRow } from './api.ts';

const url = (Deno.env.get('SUPABASE_URL') || '').trim();
const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
const configError = !url ? 'SUPABASE_URL is missing.' : !serviceKey ? 'SUPABASE_SERVICE_ROLE_KEY is missing.' : null;

const sb = configError ? null : createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const db = () => sb!;

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

let urlHost: string | null = null;
try {
  urlHost = url ? new URL(url).host : null;
} catch {
  urlHost = null;
}

const deps: ApiDeps = {
  configError,
  supabaseUrlHost: urlHost,
  diagnosticsToken: Deno.env.get('DIAGNOSTICS_TOKEN') || null,
  now: () => Date.now(),

  async findRoomByCode(code) {
    const res = await db().from('rooms').select('id,code,status,max_players,created_at').eq('code', code).maybeSingle();
    return check(res) as RoomRow | null;
  },
  async listOpenRooms(sinceIso) {
    const res = await db().from('rooms').select('id,code,status,created_at')
      .neq('status', 'finished').gte('created_at', sinceIso).order('code').limit(200);
    return (check(res) || []) as RoomRow[];
  },
  async createRoom(code) {
    const res = await db().from('rooms')
      .insert({ code, host_id: crypto.randomUUID(), max_players: 8, status: 'lobby' })
      .select('id,code').single();
    return check(res) as RoomRow;
  },
  async listPlayers(roomId) {
    const res = await db().from('players').select('id,name,faction,color,is_ready,is_host').eq('room_id', roomId);
    return (check(res) || []) as PlayerRow[];
  },
  async insertPlayer(row) {
    check(await db().from('players').insert(row));
  },
  async updatePlayer(roomId, playerId, patch) {
    const res = await db().from('players').update(patch).eq('room_id', roomId).eq('id', playerId).select('id');
    return (check(res) || []).length;
  },
  async loadState(roomId) {
    const res = await db().from('game_states').select('state_json').eq('room_id', roomId).maybeSingle();
    return ((check(res) as { state_json: Json } | null)?.state_json ?? null) as Json | null;
  },
  async saveState(roomId, state) {
    check(await db().from('game_states').upsert(
      { room_id: roomId, state_json: state, updated_at: new Date().toISOString() },
      { onConflict: 'room_id' },
    ));
  },
  async getBinding(controllerId) {
    const res = await db().from('tt_controller_bindings').select('*').eq('controller_id', controllerId).maybeSingle();
    return check(res) as BindingRow | null;
  },
  async saveBinding(row) {
    check(await db().from('tt_controller_bindings').upsert(
      { ...row, updated_at: new Date().toISOString() },
      { onConflict: 'controller_id' },
    ));
  },
  async listBindings() {
    const res = await db().from('tt_controller_bindings').select('*').order('controller_id');
    return (check(res) || []) as BindingRow[];
  },
  async broadcast(topic, event, payload) {
    const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        ...(serviceKey.startsWith('eyJ') ? { Authorization: `Bearer ${serviceKey}` } : {}),
      },
      body: JSON.stringify({ messages: [{ topic, event, payload, private: false }] }),
    });
    await res.body?.cancel();
    return res.status;
  },
};

Deno.serve(createApi(deps));
