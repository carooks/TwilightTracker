import { describe, expect, it } from 'vitest';
import { calculateOdds, seededRng, simulateOnce, unitStats, type BattleInput } from '../lib/combat/odds';

const space = (a: BattleInput['attacker'], d: BattleInput['defender']): BattleInput => ({ kind: 'space', attacker: a, defender: d });
const side = (units: BattleInput['attacker']['units'], extra: Partial<BattleInput['attacker']> = {}) => ({ units, upgrades: {}, ...extra });

describe('unit stats', () => {
  it('uses the PoK unit card numbers', () => {
    expect(unitStats('cruiser', false).combat).toBe(7);
    expect(unitStats('cruiser', true).combat).toBe(6);
    expect(unitStats('destroyer', true).afb).toEqual([6, 3]);
    expect(unitStats('warSun', false)).toMatchObject({ combat: 3, dice: 3, sustain: true });
    expect(unitStats('dreadnought', true).combat).toBe(5);
  });
});

describe('calculateOdds', () => {
  it('adds up and is repeatable with a seed', () => {
    const input = space(side({ cruiser: 2 }), side({ destroyer: 2 }));
    const a = calculateOdds(input, 2000, seededRng(7));
    const b = calculateOdds(input, 2000, seededRng(7));
    expect(a).toEqual(b);
    expect(a.attackerWins + a.defenderWins + a.draws).toBe(2000);
  });

  it('gives an empty side no chance', () => {
    const r = calculateOdds(space(side({ fighter: 1 }), side({})), 200, seededRng(1));
    expect(r.attackerWins).toBe(200);
  });

  it('makes a mirror match roughly even', () => {
    const r = calculateOdds(space(side({ cruiser: 3 }), side({ cruiser: 3 })), 20000, seededRng(3));
    expect(Math.abs(r.attackerWins - r.defenderWins) / 20000).toBeLessThan(0.03);
  });

  it('favours the bigger fleet', () => {
    const r = calculateOdds(space(side({ dreadnought: 2, carrier: 1, fighter: 3 }), side({ cruiser: 2, fighter: 2 })), 5000, seededRng(4));
    expect(r.attackerWins / 5000).toBeGreaterThan(0.9);
  });

  it('lets anti-fighter barrage shred fighter screens', () => {
    const fighters = side({ fighter: 3 });
    const withAfb = calculateOdds(space(side({ destroyer: 2 }, { upgrades: { destroyer: true } }), fighters), 5000, seededRng(5));
    const noAfb = calculateOdds(space(side({ cruiser: 2 }), fighters), 5000, seededRng(5));
    expect(withAfb.attackerWins).toBeGreaterThan(noAfb.attackerWins);
  });

  it('sustains damage before losing a ship', () => {
    // One hit on a lone dreadnought should damage it, not destroy it.
    const always: () => number = () => 0.99; // every die rolls 10
    const r = simulateOnce(space(side({ fighter: 1 }), side({ dreadnought: 1 })), always);
    expect(r.attacker).toHaveLength(0);
    expect(r.defender).toHaveLength(1);
    expect(r.defender[0].damaged).toBe(true);
  });

  it('lets a planetary shield stop dreadnought bombardment but not a war sun', () => {
    const base: BattleInput = {
      kind: 'ground',
      attacker: side({ infantry: 1, dreadnought: 3 }),
      defender: side({ infantry: 2 }),
      planetaryShield: true,
    };
    const shielded = calculateOdds(base, 4000, seededRng(9));
    const open = calculateOdds({ ...base, planetaryShield: false }, 4000, seededRng(9));
    expect(open.attackerWins).toBeGreaterThan(shielded.attackerWins);
    const warSun = calculateOdds({ ...base, attacker: side({ infantry: 1, warSun: 1 }) }, 4000, seededRng(9));
    expect(warSun.attackerWins).toBeGreaterThan(shielded.attackerWins);
  });
});
