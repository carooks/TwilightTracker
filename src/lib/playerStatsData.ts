/**
 * Loads every saved game for the player stats screens. Reads both histories and merges them;
 * nothing is moved or written.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseBrowserClient, supabaseBrowserConfigError } from './supabaseBrowser';
import {
  aggregatePlayers,
  fromCompletedGame,
  fromLoggedSession,
  mergeGames,
  type CompletedGameInput,
  type GameRecord,
  type LoggedSessionInput,
  type PlayerAggregate,
} from './playerStats';

const PAGE = 200;
const MAX_ROWS = 5000;

// Only the parts of the snapshot the stats use, so phones do not download whole games.
const COMPLETED_COLUMNS =
  'id,ended_at,duration_ms,total_rounds,winner_player_id,players_summary,players:game_snapshot->players,battles:game_snapshot->battles';

async function pageAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

async function loadTrackerGames(supabase: SupabaseClient): Promise<GameRecord[]> {
  type Row = Omit<CompletedGameInput, 'game_snapshot'> & { players: unknown; battles: unknown };
  const rows = await pageAll<Row>((from, to) =>
    supabase.from('completed_games').select(COMPLETED_COLUMNS).order('ended_at', { ascending: false }).range(from, to) as never,
  );

  // Claims tie a player slot to an account. Fetch them in chunks to keep URLs short.
  const claims = new Map<string, Map<string, string>>();
  const ids = rows.map((r) => r.id);
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase
      .from('player_claims')
      .select('completed_game_id,player_slot_id,user_id')
      .in('completed_game_id', ids.slice(i, i + 100));
    if (error) break; // claims need sign-in; stats still work by name without them
    for (const c of data ?? []) {
      if (!claims.has(c.completed_game_id)) claims.set(c.completed_game_id, new Map());
      claims.get(c.completed_game_id)!.set(c.player_slot_id, c.user_id);
    }
  }

  return rows.map((r) =>
    fromCompletedGame(
      {
        ...r,
        game_snapshot: {
          players: Array.isArray(r.players) ? (r.players as never) : [],
          battles: Array.isArray(r.battles) ? (r.battles as never) : undefined,
        },
      },
      claims.get(r.id),
    ),
  );
}

async function loadLoggedGames(supabase: SupabaseClient): Promise<GameRecord[]> {
  const rows = await pageAll<LoggedSessionInput>((from, to) =>
    supabase
      .from('tt_game_sessions')
      .select('id,played_at,duration_minutes,tt_game_results(player_profile_id,player_name,faction,points,is_winner)')
      .order('played_at', { ascending: false })
      .range(from, to) as never,
  );
  return rows.map(fromLoggedSession);
}

export interface PlayerStatsData {
  games: GameRecord[];
  players: PlayerAggregate[];
  /** Sources that could not be read, e.g. hand-logged games when signed out. */
  missing: Array<'tracker' | 'logged'>;
}

export async function loadPlayerStats(client?: SupabaseClient | null): Promise<PlayerStatsData> {
  if (supabaseBrowserConfigError) return { games: [], players: [], missing: ['tracker', 'logged'] };
  const supabase = client ?? getSupabaseBrowserClient();
  const missing: PlayerStatsData['missing'] = [];
  const [tracker, logged] = await Promise.all([
    loadTrackerGames(supabase).catch((e) => {
      console.warn('[stats] completed games failed', e);
      missing.push('tracker');
      return [] as GameRecord[];
    }),
    loadLoggedGames(supabase).catch(() => {
      missing.push('logged');
      return [] as GameRecord[];
    }),
  ]);
  const games = mergeGames(tracker, logged);
  return { games, players: aggregatePlayers(games), missing };
}
