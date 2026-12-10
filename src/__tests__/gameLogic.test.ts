import { describe, expect, it } from 'vitest';
import {
  allPlayersPassed,
  allStrategyCardsAssigned,
  canEnterAgenda,
  deriveTurnOrder,
  getNextActivePlayerIndex,
  resetPlayerPasses,
} from '../gameLogic';
import { formatTime } from '../hooks/useGameTimer';
import { makePlayer, makeState } from './fixtures';

describe('strategy phase', () => {
  it('needs a non-blank strategy card for every player', () => {
    expect(allStrategyCardsAssigned([makePlayer({ strategyCard: '1 - Leadership' })])).toBe(true);
    expect(allStrategyCardsAssigned([makePlayer({ strategyCard: '1 - Leadership' }), makePlayer({ id: 'p2', strategyCard: '  ' })])).toBe(false);
    expect(allStrategyCardsAssigned([makePlayer()])).toBe(false);
  });

  it('orders turns by strategy card initiative, unassigned last', () => {
    const players = [
      makePlayer({ id: 'a', strategyCard: '8 - Imperial' }),
      makePlayer({ id: 'b' }),
      makePlayer({ id: 'c', strategyCard: '1 - Leadership' }),
      makePlayer({ id: 'd', strategyCard: '5 - Trade' }),
    ];
    expect(deriveTurnOrder(players)).toEqual(['c', 'd', 'a', 'b']);
  });
});

describe('action phase', () => {
  const players = ['a', 'b', 'c'].map((id) => makePlayer({ id }));

  it('skips passed players and wraps around the table', () => {
    const state = makeState({
      players: [players[0], { ...players[1], hasPassed: true }, players[2]],
      turnOrder: ['a', 'b', 'c'],
      currentPlayerIndex: 0,
    });
    expect(getNextActivePlayerIndex(state)).toBe(2);
    expect(getNextActivePlayerIndex({ ...state, currentPlayerIndex: 2 })).toBe(0);
  });

  it('returns -1 once everyone has passed', () => {
    const passed = players.map((p) => ({ ...p, hasPassed: true }));
    expect(allPlayersPassed(passed)).toBe(true);
    expect(getNextActivePlayerIndex(makeState({ players: passed, turnOrder: ['a', 'b', 'c'] }))).toBe(-1);
  });

  it('clears passes for the next round without mutating input', () => {
    const passed = players.map((p) => ({ ...p, hasPassed: true }));
    const reset = resetPlayerPasses(passed);
    expect(reset.every((p) => !p.hasPassed)).toBe(true);
    expect(passed.every((p) => p.hasPassed)).toBe(true);
  });
});

describe('agenda unlock', () => {
  it('needs both Mecatol Rex and the custodians token', () => {
    expect(canEnterAgenda(makeState({ mecaxTaken: true, custodiansClaimed: true }))).toBe(true);
    expect(canEnterAgenda(makeState({ mecaxTaken: true, custodiansClaimed: false }))).toBe(false);
  });
});

describe('formatTime', () => {
  it('formats as hh:mm:ss', () => {
    expect(formatTime(0)).toBe('00:00:00');
    expect(formatTime(3_725_999)).toBe('01:02:05');
  });
});
