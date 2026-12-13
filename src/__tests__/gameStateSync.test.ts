import { describe, expect, it } from 'vitest';
import { createLatestWriter, isOwnEcho, stampState } from '../lib/gameStateSync';

describe('game state sync', () => {
  it('recognizes only its own echoes', () => {
    const mine = stampState({ currentRound: 2 }, 'tab-a');
    expect(isOwnEcho(mine, 'tab-a')).toBe(true);
    expect(isOwnEcho(mine, 'tab-b')).toBe(false);
    expect(isOwnEcho({ currentRound: 2, _sync: { client: 'ti4-api', seq: 1 } }, 'tab-a')).toBe(false);
    expect(isOwnEcho({ currentRound: 2 }, 'tab-a')).toBe(false);
    expect(isOwnEcho(null, 'tab-a')).toBe(false);
  });

  it('stamps increasing sequence numbers without touching the input', () => {
    const input = { a: 1 };
    const one = stampState(input, 'x');
    const two = stampState(input, 'x');
    expect(two._sync.seq).toBeGreaterThan(one._sync.seq);
    expect(input).toEqual({ a: 1 });
  });

  it('writes one at a time and always ends with the newest value', async () => {
    const written: number[] = [];
    let active = 0;
    let maxActive = 0;
    const write = createLatestWriter(async (v: number) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      written.push(v);
      active--;
    });
    const all = [write(1), write(2), write(3), write(4)];
    await Promise.all(all);
    expect(maxActive).toBe(1);
    expect(written[0]).toBe(1);
    expect(written[written.length - 1]).toBe(4);
    expect(written).not.toContain(2); // superseded while 1 was in flight
    await write(5);
    expect(written[written.length - 1]).toBe(5);
  });

  it('keeps writing after a failed write', async () => {
    const written: number[] = [];
    const write = createLatestWriter(async (v: number) => {
      if (v === 1) throw new Error('boom');
      written.push(v);
    });
    await write(1);
    await write(2);
    expect(written).toEqual([2]);
  });
});
