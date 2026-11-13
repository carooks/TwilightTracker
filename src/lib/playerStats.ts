/**
 * Per-player statistics across every saved game.
 *
 * Games come from two places: games the tracker saved when they ended (`completed_games`, with
 * the full game snapshot) and games logged by hand on the Metrics screen (`tt_game_sessions`).
 * Both are turned into GameRecords, duplicates are dropped, and players are grouped by their
 * claimed account when there is one, otherwise by name.
 */
import type { GameState, Player } from '../types';

export type GameSource = 'tracker' | 'logged';

export interface PlayerRecord {
  key: string;
  name: string;
  faction: string;
  vp: number;
  isWinner: boolean;
  /** Finishing position, 1 = winner. */
  place: number;
  userId?: string | null;
  turns?: number;
  timeMs?: number;
  publicObjectives?: number;
  secretObjectives?: number;
  battlesFought?: number;
  battlesWon?: number;
}

export interface GameRecord {
  id: string;
  source: GameSource;
  playedAt: string;
  durationMs: number | null;
  rounds: number | null;
  players: PlayerRecord[];
}

export interface FactionLine {
  faction: string;
  games: number;
  wins: number;
}

export interface PlayerAggregate {
  key: string;
  name: string;
  userId: string | null;
  games: number;
  wins: number;
  winRate: number;
  avgVp: number;
  bestVp: number;
  avgPlace: number;
  factions: FactionLine[];
  /** Only from tracker games, where turn timing was recorded. */
  turns: number;
  turnTimeMs: number;
  avgTurnMs: number | null;
  publicObjectives: number;
  secretObjectives: number;
  battlesFought: number;
  battlesWon: number;
  lastPlayed: string;
  history: Array<{ gameId: string; name: string; playedAt: string; faction: string; vp: number; place: number; isWinner: boolean; playerCount: number; source: GameSource }>;
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function playerKey(name: string, userId?: string | null): string {
  return userId ? `u:${userId}` : `n:${normalizeName(name)}`;
}

function withPlaces(players: Omit<PlayerRecord, 'place'>[]): PlayerRecord[] {
  const sorted = [...players].sort((a, b) => Number(b.isWinner) - Number(a.isWinner) || b.vp - a.vp);
  return players.map((p) => {
    // Ties share the better place.
    const better = sorted.filter((q) => (q.isWinner && !p.isWinner) || (q.isWinner === p.isWinner && q.vp > p.vp)).length;
    return { ...p, place: better + 1 };
  });
}

export interface CompletedGameInput {
  id: string;
  ended_at: string;
  duration_ms: number | null;
  total_rounds: number | null;
  winner_player_id: string | null;
  players_summary: Array<{ id: string; name: string; faction: string; victoryPoints: number }>;
  game_snapshot?: Partial<GameState> | null;
}

/** A tracker game. `claims` maps player-slot id to the account that claimed it. */
export function fromCompletedGame(row: CompletedGameInput, claims: Map<string, string> = new Map()): GameRecord {
  const snapshotPlayers = new Map<string, Player>((row.game_snapshot?.players ?? []).map((p) => [p.id, p]));
  const battles = row.game_snapshot?.battles ?? [];
  const players = (row.players_summary ?? []).map((slot) => {
    const full = snapshotPlayers.get(slot.id);
    const userId = claims.get(slot.id) ?? null;
    const fought = battles.filter((b) => b.attackerPlayerId === slot.id || b.defenderPlayerId === slot.id);
    return {
      key: playerKey(slot.name, userId),
      name: slot.name,
      faction: slot.faction ?? '',
      vp: slot.victoryPoints ?? 0,
      isWinner: row.winner_player_id === slot.id,
      userId,
      turns: full?.totalTurns,
      timeMs: full?.totalTimeMs,
      publicObjectives: full?.publicObjectivesScored,
      secretObjectives: full?.secretObjectivesScored,
      battlesFought: row.game_snapshot?.battles ? fought.length : undefined,
      battlesWon: row.game_snapshot?.battles ? fought.filter((b) => b.winnerPlayerId === slot.id).length : undefined,
    };
  });
  return {
    id: row.id,
    source: 'tracker',
    playedAt: row.ended_at,
    durationMs: row.duration_ms ?? null,
    rounds: row.total_rounds ?? null,
    players: withPlaces(players),
  };
}

export interface LoggedSessionInput {
  id: string;
  played_at: string;
  duration_minutes: number | null;
  tt_game_results: Array<{ player_profile_id: string | null; player_name: string; faction: string; points: number; is_winner: boolean }>;
}

/** A game logged by hand on the Metrics screen. */
export function fromLoggedSession(row: LoggedSessionInput): GameRecord {
  const players = (row.tt_game_results ?? []).map((r) => ({
    key: playerKey(r.player_name, r.player_profile_id),
    name: r.player_name,
    faction: r.faction ?? '',
    vp: r.points ?? 0,
    isWinner: !!r.is_winner,
    userId: r.player_profile_id,
  }));
  return {
    id: row.id,
    source: 'logged',
    playedAt: row.played_at,
    durationMs: row.duration_minutes != null ? row.duration_minutes * 60000 : null,
    rounds: null,
    players: withPlaces(players),
  };
}

function fingerprint(g: GameRecord): string {
  const day = g.playedAt.slice(0, 10);
  const people = g.players
    .map((p) => `${normalizeName(p.name)}=${p.vp}`)
    .sort()
    .join('|');
  return `${day}#${people}`;
}

/**
 * Merge both sources. A hand-logged game with the same day, players and points as a tracker
 * game is the same game logged twice, so only the tracker copy (which has more detail) is kept.
 */
export function mergeGames(tracker: GameRecord[], logged: GameRecord[]): GameRecord[] {
  const seen = new Set(tracker.map(fingerprint));
  const extra = logged.filter((g) => !seen.has(fingerprint(g)));
  return [...tracker, ...extra].sort((a, b) => (a.playedAt < b.playedAt ? 1 : -1));
}

/**
 * Group the same person across games. A player who claimed some games with an account and
 * not others is folded under the account when the name matches.
 */
export function aggregatePlayers(games: GameRecord[]): PlayerAggregate[] {
  const nameToUser = new Map<string, string>();
  for (const g of games) for (const p of g.players) if (p.userId) nameToUser.set(normalizeName(p.name), p.userId);

  const map = new Map<string, PlayerAggregate & { placeSum: number; vpSum: number }>();
  for (const g of games) {
    for (const p of g.players) {
      const userId = p.userId ?? nameToUser.get(normalizeName(p.name)) ?? null;
      const key = playerKey(p.name, userId);
      let a = map.get(key);
      if (!a) {
        a = {
          key,
          name: p.name,
          userId,
          games: 0,
          wins: 0,
          winRate: 0,
          avgVp: 0,
          bestVp: 0,
          avgPlace: 0,
          factions: [],
          turns: 0,
          turnTimeMs: 0,
          avgTurnMs: null,
          publicObjectives: 0,
          secretObjectives: 0,
          battlesFought: 0,
          battlesWon: 0,
          lastPlayed: g.playedAt,
          history: [],
          placeSum: 0,
          vpSum: 0,
        };
        map.set(key, a);
      }
      a.games++;
      if (p.isWinner) a.wins++;
      a.vpSum += p.vp;
      a.placeSum += p.place;
      a.bestVp = Math.max(a.bestVp, p.vp);
      if (g.playedAt > a.lastPlayed) {
        a.lastPlayed = g.playedAt;
        a.name = p.name; // show the most recent spelling
      }
      if (p.faction) {
        let f = a.factions.find((x) => x.faction === p.faction);
        if (!f) a.factions.push((f = { faction: p.faction, games: 0, wins: 0 }));
        f.games++;
        if (p.isWinner) f.wins++;
      }
      if (p.turns && p.timeMs) {
        a.turns += p.turns;
        a.turnTimeMs += p.timeMs;
      }
      a.publicObjectives += p.publicObjectives ?? 0;
      a.secretObjectives += p.secretObjectives ?? 0;
      a.battlesFought += p.battlesFought ?? 0;
      a.battlesWon += p.battlesWon ?? 0;
      a.history.push({
        gameId: g.id,
        name: p.name,
        playedAt: g.playedAt,
        faction: p.faction,
        vp: p.vp,
        place: p.place,
        isWinner: p.isWinner,
        playerCount: g.players.length,
        source: g.source,
      });
    }
  }

  return [...map.values()]
    .map(({ placeSum, vpSum, ...a }) => ({
      ...a,
      winRate: a.games ? a.wins / a.games : 0,
      avgVp: a.games ? vpSum / a.games : 0,
      avgPlace: a.games ? placeSum / a.games : 0,
      avgTurnMs: a.turns ? a.turnTimeMs / a.turns : null,
      factions: a.factions.sort((x, y) => y.games - x.games || y.wins - x.wins),
      history: a.history.sort((x, y) => (x.playedAt < y.playedAt ? 1 : -1)),
    }))
    .sort((x, y) => y.wins - x.wins || y.winRate - x.winRate || y.avgVp - x.avgVp);
}
