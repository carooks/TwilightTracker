// Wireless controllers publish button presses straight to a Supabase Realtime
// broadcast channel. No bridge server is involved: an ESP32 (or the optional
// Raspberry Pi relay) does one HTTPS POST per press to
//   {SUPABASE_URL}/realtime/v1/api/broadcast
// and the browser that has "Hardware Controllers" enabled listens on the
// same channel. See docs/HARDWARE_INTEGRATION.md.

export const CONTROLLER_EVENT = 'button';
export const CONTROLLER_TOPIC_PREFIX = 'ti4-controllers:';
const TABLE_CODE_STORAGE_KEY = 'controller-table-code';

export type ControllerAction = 'ADVANCE_TURN' | 'PASS' | 'START_TURN' | 'END_TURN';
const ACTIONS: readonly ControllerAction[] = ['ADVANCE_TURN', 'PASS', 'START_TURN', 'END_TURN'];

export interface ControllerPress {
  controllerId: string;
  playerSlot: number;
  action: ControllerAction;
  /** Per-controller counter from the firmware, used to drop duplicate deliveries. */
  seq?: number;
  timestamp: number;
}

/** Table codes are what the firmware is flashed with. Keep them URL- and C-string-safe. */
export function normalizeTableCode(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32);
}

export function controllerTopic(tableCode: string): string {
  return `${CONTROLLER_TOPIC_PREFIX}${normalizeTableCode(tableCode)}`;
}

export function generateTableCode(random: () => number = Math.random): string {
  // Unambiguous letters/digits; the code doubles as a light shared secret, since
  // anyone who knows it (and the public anon key) can press buttons at this table.
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'table-';
  for (let i = 0; i < 8; i++) out += alphabet[Math.floor(random() * alphabet.length)];
  return out;
}

export function loadTableCode(): string {
  try {
    const saved = normalizeTableCode(localStorage.getItem(TABLE_CODE_STORAGE_KEY) || '');
    if (saved) return saved;
    const fresh = generateTableCode();
    localStorage.setItem(TABLE_CODE_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return generateTableCode();
  }
}

export function saveTableCode(code: string): string {
  const normalized = normalizeTableCode(code);
  try {
    if (normalized) localStorage.setItem(TABLE_CODE_STORAGE_KEY, normalized);
  } catch {
    // ignore storage failures; the code still applies for this session
  }
  return normalized;
}

/**
 * Validate a broadcast payload. Accepts the same body the old Railway
 * `/api/button` endpoint took, so existing firmware only needs a new URL.
 */
export function parseControllerPress(raw: unknown, now: number = Date.now()): ControllerPress | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const controllerId = typeof r.controllerId === 'string' ? r.controllerId.trim() : '';
  if (!controllerId || controllerId.length > 64) return null;

  const slot = typeof r.playerSlot === 'string' ? Number(r.playerSlot) : r.playerSlot;
  if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0 || slot > 7) return null;

  const action = typeof r.action === 'string' ? r.action.trim().toUpperCase() : 'ADVANCE_TURN';
  if (!ACTIONS.includes(action as ControllerAction)) return null;

  const seq = typeof r.seq === 'number' && Number.isFinite(r.seq) ? r.seq : undefined;
  const ts = typeof r.timestamp === 'number' && Number.isFinite(r.timestamp) ? r.timestamp : now;

  return { controllerId, playerSlot: slot, action: action as ControllerAction, seq, timestamp: ts };
}

/**
 * Drops repeats: the same (controller, slot, seq) twice, or — for firmware
 * that sends no seq — the same button again within `windowMs`.
 */
export function createPressDeduper(windowMs = 400) {
  const lastSeq = new Map<string, number>();
  const lastAt = new Map<string, number>();
  return (press: ControllerPress, receivedAt: number = Date.now()): boolean => {
    const key = `${press.controllerId}#${press.playerSlot}`;
    if (press.seq !== undefined) {
      if (lastSeq.get(key) === press.seq) return false;
      lastSeq.set(key, press.seq);
      return true;
    }
    const prev = lastAt.get(key);
    lastAt.set(key, receivedAt);
    return prev === undefined || receivedAt - prev >= windowMs;
  };
}
