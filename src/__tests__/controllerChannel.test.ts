import { describe, expect, it } from 'vitest';
import {
  controllerTopic,
  createPressDeduper,
  generateTableCode,
  normalizeTableCode,
  parseControllerPress,
} from '../lib/controllerChannel';

describe('controller channel', () => {
  it('normalizes table codes so firmware and site agree', () => {
    expect(normalizeTableCode('  Table-AB12 ')).toBe('table-ab12');
    expect(normalizeTableCode('my table!')).toBe('mytable');
    expect(controllerTopic('Table-X')).toBe('ti4-controllers:table-x');
  });

  it('generates codes that survive normalization', () => {
    const code = generateTableCode(() => 0.5);
    expect(code).toMatch(/^table-[a-z2-9]{8}$/);
    expect(normalizeTableCode(code)).toBe(code);
  });

  it('accepts the legacy /api/button body unchanged', () => {
    const press = parseControllerPress({ controllerId: 'controller-1', playerSlot: 0, action: 'ADVANCE_TURN', timestamp: 5 });
    expect(press).toEqual({ controllerId: 'controller-1', playerSlot: 0, action: 'ADVANCE_TURN', seq: undefined, timestamp: 5 });
  });

  it('defaults the action and coerces a string slot', () => {
    const press = parseControllerPress({ controllerId: 'c2', playerSlot: '1' }, 99);
    expect(press?.action).toBe('ADVANCE_TURN');
    expect(press?.playerSlot).toBe(1);
    expect(press?.timestamp).toBe(99);
    expect(parseControllerPress({ controllerId: 'c2', playerSlot: 0, action: 'pass' })?.action).toBe('PASS');
  });

  it('rejects malformed presses', () => {
    expect(parseControllerPress(null)).toBeNull();
    expect(parseControllerPress({ playerSlot: 0 })).toBeNull();
    expect(parseControllerPress({ controllerId: 'c', playerSlot: -1 })).toBeNull();
    expect(parseControllerPress({ controllerId: 'c', playerSlot: 1.5 })).toBeNull();
    expect(parseControllerPress({ controllerId: 'c', playerSlot: 0, action: 'SELF_DESTRUCT' })).toBeNull();
  });

  it('drops duplicate deliveries by seq', () => {
    const accept = createPressDeduper();
    const p = { controllerId: 'c', playerSlot: 0, action: 'ADVANCE_TURN' as const, timestamp: 0 };
    expect(accept({ ...p, seq: 1 }, 0)).toBe(true);
    expect(accept({ ...p, seq: 1 }, 5000)).toBe(false);
    expect(accept({ ...p, seq: 2 }, 5001)).toBe(true);
    expect(accept({ ...p, playerSlot: 1, seq: 2 }, 5002)).toBe(true);
  });

  it('debounces presses without seq by time', () => {
    const accept = createPressDeduper(400);
    const p = { controllerId: 'c', playerSlot: 0, action: 'ADVANCE_TURN' as const, timestamp: 0 };
    expect(accept(p, 1000)).toBe(true);
    expect(accept(p, 1200)).toBe(false);
    expect(accept(p, 1700)).toBe(true);
  });
});
