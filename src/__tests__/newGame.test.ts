import { describe, expect, it } from 'vitest';
import { createNewGameState, createPlayer } from '../lib/newGame';
import { playersAtTarget, vpTarget } from '../lib/victory';
import { makePlayer } from './fixtures';

describe('createNewGameState', () => {
  const players = [
    createPlayer({ id: 'a', name: 'Ann', faction: 'Xxcha', color: '#0f0' }),
    createPlayer({ id: 'b', name: 'Bo', faction: 'Sol', color: '#00f' }),
  ];

  it('starts round 1 in the Strategy phase with zeroed scores', () => {
    const state = createNewGameState(players, 1000);
    expect(state.currentRound).toBe(1);
    expect(state.currentPhase).toBe('Strategy');
    expect(state.gameStartTime).toBe(1000);
    expect(state.turnOrder).toEqual(['a', 'b']);
    expect(state.vpHistory).toEqual([{ roundNumber: 1, playerVPs: { a: 0, b: 0 } }]);
    expect(state.players.every((p) => p.victoryPoints === 0 && !p.hasPassed)).toBe(true);
  });

  it('gives each player its own phase-time object', () => {
    players[0].timeByPhase.Action = 5;
    expect(players[1].timeByPhase.Action).toBe(0);
  });
});

describe('victory', () => {
  it('defaults to 10 points and accepts a 14 point game', () => {
    const players = [createPlayer({ id: 'a', name: 'A', faction: 'x', color: '#fff' })];
    expect(vpTarget(createNewGameState(players))).toBe(10);
    expect(vpTarget(createNewGameState(players, 0, 14))).toBe(14);
    expect(vpTarget({})).toBe(10);
  });

  it('breaks a tie at the target by initiative order', () => {
    const players = [
      makePlayer({ id: 'a', victoryPoints: 10, strategyCard: '7 - Technology' }),
      makePlayer({ id: 'b', victoryPoints: 10, strategyCard: '2 - Diplomacy' }),
      makePlayer({ id: 'c', victoryPoints: 9 }),
    ];
    expect(playersAtTarget({ players }).map((p) => p.id)).toEqual(['b', 'a']);
    expect(playersAtTarget({ players, vpTarget: 14 })).toEqual([]);
  });
});
