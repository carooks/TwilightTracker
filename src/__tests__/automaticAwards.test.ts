import { describe, expect, it } from 'vitest';
import { computeAutomaticAwards, ensureAllPlayersHaveAwards } from '../automaticAwards';
import { makePlayer, makeState } from './fixtures';

const byAward = (list: { awardId: string; playerId: string }[]) =>
  Object.fromEntries(list.map((a) => [a.awardId, a.playerId]));

describe('automatic awards', () => {
  it('picks fastest and slowest by average turn time', () => {
    const state = makeState({
      players: [
        makePlayer({ id: 'a', totalTurns: 4, totalTimeMs: 400_000 }),
        makePlayer({ id: 'b', totalTurns: 4, totalTimeMs: 80_000 }),
        makePlayer({ id: 'c', totalTurns: 2, totalTimeMs: 300_000 }),
      ],
    });
    const awards = byAward(computeAutomaticAwards(state));
    expect(awards.fastest_player).toBe('b');
    expect(awards.slowest_player).toBe('c');
    expect(awards.most_time).toBe('a');
  });

  it('still awards fastest/slowest when the first player took no turns', () => {
    const state = makeState({
      players: [
        makePlayer({ id: 'idle' }),
        makePlayer({ id: 'quick', totalTurns: 3, totalTimeMs: 30_000 }),
        makePlayer({ id: 'slow', totalTurns: 3, totalTimeMs: 300_000 }),
      ],
    });
    const awards = byAward(computeAutomaticAwards(state));
    expect(awards.fastest_player).toBe('quick');
    expect(awards.slowest_player).toBe('slow');
  });

  it('counts battles for both sides and objectives per player', () => {
    const state = makeState({
      players: ['a', 'b', 'c'].map((id) => makePlayer({ id })),
      battles: [
        { attackerPlayerId: 'a', defenderPlayerId: 'b' },
        { attackerPlayerId: 'a', defenderPlayerId: 'c' },
      ] as any,
      objectives: [{ playerId: 'c' }, { playerId: 'c' }, { playerId: 'b' }] as any,
    });
    const awards = byAward(computeAutomaticAwards(state));
    expect(awards.most_battles).toBe('a');
    expect(awards.most_objectives).toBe('c');
  });

  it('handles an empty game without throwing', () => {
    expect(computeAutomaticAwards(makeState())).toEqual([]);
  });

  it('gives everyone without an award a participant award', () => {
    const players = ['a', 'b'].map((id) => makePlayer({ id }));
    const result = ensureAllPlayersHaveAwards(players, [{ awardId: 'most_time', playerId: 'a', reason: '' }]);
    expect(result).toContainEqual(expect.objectContaining({ awardId: 'participant', playerId: 'b' }));
    expect(result.filter((r) => r.playerId === 'a')).toHaveLength(1);
  });
});
