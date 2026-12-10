import { describe, expect, it } from 'vitest';
import { aggregatePlayers, fromCompletedGame, fromLoggedSession, mergeGames } from '../lib/playerStats';
import { makePlayer } from './fixtures';

const trackerGame = (id: string, day: string, slots: Array<[string, string, number]>, winner: string, extra = {}) =>
  fromCompletedGame({
    id,
    ended_at: `${day}T22:00:00Z`,
    duration_ms: 4 * 3600000,
    total_rounds: 5,
    winner_player_id: winner,
    players_summary: slots.map(([sid, name, vp]) => ({ id: sid, name, faction: `F-${name}`, victoryPoints: vp })),
    game_snapshot: {
      players: slots.map(([sid, name, vp]) => makePlayer({ id: sid, name, victoryPoints: vp, totalTurns: 10, totalTimeMs: 600000 })),
      battles: [{ id: 'b', attackerPlayerId: 'a', defenderPlayerId: 'b', winnerPlayerId: 'a' } as never],
    },
    ...extra,
  });

describe('player stats', () => {
  const g1 = trackerGame('g1', '2026-10-01', [['a', 'Chad', 10], ['b', 'Sam', 7], ['c', 'Lee', 7]], 'a');
  const g2 = trackerGame('g2', '2026-10-08', [['a', 'chad ', 8], ['b', 'Sam', 10]], 'b');

  it('adds up wins, VP, places and turn time per person across games', () => {
    const stats = aggregatePlayers([g1, g2]);
    const chad = stats.find((s) => s.name.toLowerCase().trim() === 'chad')!;
    expect(chad.games).toBe(2);
    expect(chad.wins).toBe(1);
    expect(chad.avgVp).toBe(9);
    expect(chad.bestVp).toBe(10);
    expect(chad.avgPlace).toBe(1.5);
    expect(chad.avgTurnMs).toBe(60000);
    expect(chad.battlesWon).toBe(2);
    expect(chad.history[0].gameId).toBe('g2');
  });

  it('lets tied players share a place', () => {
    const sam = g1.players.find((p) => p.name === 'Sam')!;
    const lee = g1.players.find((p) => p.name === 'Lee')!;
    expect(sam.place).toBe(2);
    expect(lee.place).toBe(2);
  });

  it('tracks how each faction did', () => {
    const sam = aggregatePlayers([g1, g2]).find((s) => s.name.toLowerCase().trim() === 'sam')!;
    expect(sam.factions).toEqual([{ faction: 'F-Sam', games: 2, wins: 1 }]);
  });

  it('drops a hand-logged copy of a tracker game but keeps other logged games', () => {
    const copy = fromLoggedSession({
      id: 'l1',
      played_at: '2026-10-01',
      duration_minutes: 240,
      tt_game_results: [
        { player_profile_id: null, player_name: 'Chad', faction: 'x', points: 10, is_winner: true },
        { player_profile_id: null, player_name: 'Sam', faction: 'y', points: 7, is_winner: false },
        { player_profile_id: null, player_name: 'Lee', faction: 'z', points: 7, is_winner: false },
      ],
    });
    const other = fromLoggedSession({ ...copy && { id: 'l2', played_at: '2025-05-05', duration_minutes: null, tt_game_results: [
      { player_profile_id: null, player_name: 'Chad', faction: 'x', points: 4, is_winner: false },
      { player_profile_id: null, player_name: 'Max', faction: 'y', points: 10, is_winner: true },
    ] } });
    const merged = mergeGames([g1, g2], [copy, other]);
    expect(merged.map((g) => g.id)).toEqual(['g2', 'g1', 'l2']);
    expect(aggregatePlayers(merged).find((s) => s.name.toLowerCase().trim() === 'chad')!.games).toBe(3);
  });

  it('folds unclaimed games into the account that claimed the same name', () => {
    const claimed = fromCompletedGame(
      { id: 'g3', ended_at: '2026-11-01T00:00:00Z', duration_ms: 0, total_rounds: 4, winner_player_id: 'x', players_summary: [{ id: 'x', name: 'Chad', faction: 'F', victoryPoints: 10 }] },
      new Map([['x', 'user-1']]),
    );
    const stats = aggregatePlayers([g1, claimed]);
    const chad = stats.find((s) => s.userId === 'user-1')!;
    expect(chad.games).toBe(2);
    expect(stats.filter((s) => s.name === 'Chad')).toHaveLength(1);
  });
});
