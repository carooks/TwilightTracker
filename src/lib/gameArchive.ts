import { supabaseBrowser, supabaseBrowserConfigError } from './supabaseBrowser';
import type { GameState } from '../types';
import { playersAtTarget } from './victory';

export interface CompletedGameRow {
  id: string;
  host_user_id: string | null;
  ended_at: string;
  started_at: string | null;
  duration_ms: number;
  total_rounds: number;
  player_count: number;
  winner_player_id: string | null;
  winner_name: string | null;
  winner_faction: string | null;
  winner_vp: number | null;
  players_summary: PlayerSummarySlot[];
  game_snapshot: GameState;
}

export interface PlayerSummarySlot {
  id: string;
  name: string;
  faction: string;
  color: string;
  victoryPoints: number;
}

export interface PlayerClaimRow {
  id: string;
  user_id: string;
  completed_game_id: string;
  player_slot_id: string;
  player_name_at_claim: string;
  claimed_at: string;
}

export interface LegacyStatsRow {
  user_id: string;
  games_played: number;
  wins: number;
  avg_vp: number;
  best_vp: number;
  total_time_ms: number;
  last_played_at: string;
}

/**
 * Persist a finished GameState to `completed_games`. Safe to call while
 * signed in or anonymous; when anonymous, host_user_id is stored as NULL and
 * the game can later be claimed like any other.
 *
 * Returns the new row id, or null on failure.
 */
export async function archiveCompletedGame(
  gameState: GameState,
  userId: string | null
): Promise<string | null> {
  if (supabaseBrowserConfigError) {
    console.warn('[archive] Supabase not configured; skipping archive.');
    return null;
  }

  try {
    // Whoever reached the target wins (ties go by initiative); if nobody did, the VP leader.
    const rankedPlayers = [...gameState.players].sort(
      (a, b) => b.victoryPoints - a.victoryPoints
    );
    const winner = playersAtTarget(gameState)[0] ?? rankedPlayers[0];

    const players_summary: PlayerSummarySlot[] = gameState.players.map((p) => ({
      id: p.id,
      name: p.name,
      faction: p.faction,
      color: p.color,
      victoryPoints: p.victoryPoints,
    }));

    const started_at = gameState.gameStartTime
      ? new Date(gameState.gameStartTime).toISOString()
      : null;
    const duration_ms = gameState.gameStartTime
      ? Date.now() - gameState.gameStartTime
      : 0;

    const row = {
      host_user_id: userId,
      started_at,
      duration_ms,
      total_rounds: gameState.currentRound,
      player_count: gameState.players.length,
      winner_player_id: winner?.id ?? null,
      winner_name: winner?.name ?? null,
      winner_faction: winner?.faction ?? null,
      winner_vp: winner?.victoryPoints ?? null,
      players_summary,
      game_snapshot: gameState,
    };

    const { data, error } = await supabaseBrowser
      .from('completed_games')
      .insert(row)
      .select('id')
      .single();

    if (error) {
      console.warn('[archive] insert failed', error);
      return null;
    }
    return data.id;
  } catch (err) {
    console.warn('[archive] unexpected error', err);
    return null;
  }
}

/** Load the most recent completed games (newest first). */
export async function listCompletedGames(limit = 50): Promise<CompletedGameRow[]> {
  if (supabaseBrowserConfigError) return [];
  const { data, error } = await supabaseBrowser
    .from('completed_games')
    .select('*')
    .order('ended_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.warn('[archive] list failed', error);
    return [];
  }
  return (data ?? []) as CompletedGameRow[];
}

/** Load all claims for the games in `gameIds`. Empty array is a no-op. */
export async function listClaimsForGames(
  gameIds: string[]
): Promise<PlayerClaimRow[]> {
  if (supabaseBrowserConfigError || gameIds.length === 0) return [];
  const { data, error } = await supabaseBrowser
    .from('player_claims')
    .select('*')
    .in('completed_game_id', gameIds);
  if (error) {
    console.warn('[archive] claims list failed', error);
    return [];
  }
  return (data ?? []) as PlayerClaimRow[];
}

/** Claim a player-slot for the signed-in user. */
export async function claimPlayerSlot(params: {
  userId: string;
  completedGameId: string;
  playerSlotId: string;
  playerName: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (supabaseBrowserConfigError) return { ok: false, error: supabaseBrowserConfigError };
  const { error } = await supabaseBrowser.from('player_claims').insert({
    user_id: params.userId,
    completed_game_id: params.completedGameId,
    player_slot_id: params.playerSlotId,
    player_name_at_claim: params.playerName,
  });
  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: 'That slot is already claimed.' };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Release the caller's own claim on a slot. */
export async function releaseClaim(claimId: string): Promise<boolean> {
  if (supabaseBrowserConfigError) return false;
  const { error } = await supabaseBrowser
    .from('player_claims')
    .delete()
    .eq('id', claimId);
  if (error) {
    console.warn('[archive] release claim failed', error);
    return false;
  }
  return true;
}

/** Read the user_legacy_stats view for the given user. */
export async function getLegacyStats(
  userId: string
): Promise<LegacyStatsRow | null> {
  if (supabaseBrowserConfigError) return null;
  const { data, error } = await supabaseBrowser
    .from('user_legacy_stats')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.warn('[archive] legacy stats failed', error);
    return null;
  }
  return (data as LegacyStatsRow | null) ?? null;
}

/** Read legacy stats for a batch of users (used by Compare). */
export async function getLegacyStatsBatch(
  userIds: string[]
): Promise<LegacyStatsRow[]> {
  if (supabaseBrowserConfigError || userIds.length === 0) return [];
  const { data, error } = await supabaseBrowser
    .from('user_legacy_stats')
    .select('*')
    .in('user_id', userIds);
  if (error) {
    console.warn('[archive] legacy stats batch failed', error);
    return [];
  }
  return (data ?? []) as LegacyStatsRow[];
}

/** Fetch display names for a set of user ids. */
export async function getProfiles(
  userIds: string[]
): Promise<{ id: string; display_name: string }[]> {
  if (supabaseBrowserConfigError || userIds.length === 0) return [];
  const { data, error } = await supabaseBrowser
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds);
  if (error) {
    console.warn('[archive] profiles fetch failed', error);
    return [];
  }
  return (data ?? []) as { id: string; display_name: string }[];
}

/** List all profiles (for Compare view opponent picker). */
export async function listProfiles(
  limit = 100
): Promise<{ id: string; display_name: string }[]> {
  if (supabaseBrowserConfigError) return [];
  const { data, error } = await supabaseBrowser
    .from('profiles')
    .select('id, display_name')
    .order('display_name', { ascending: true })
    .limit(limit);
  if (error) {
    console.warn('[archive] list profiles failed', error);
    return [];
  }
  return (data ?? []) as { id: string; display_name: string }[];
}
