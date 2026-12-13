// The host writes the whole game state to Supabase on every change, and Supabase
// Realtime then sends each write back to every subscriber, the host included.
// Those echoes can arrive after the host has already moved on, and applying a
// stale echo rolls the host back: strategy picks reappear right after a new
// round clears them (so the Action phase starts by itself), or a turn timer
// that was just started gets cleared (so "Start Turn" has to be clicked again).
//
// Each write is stamped with this tab's id so the host can ignore its own
// echoes. Writes from anyone else (the ti4-api function, another tab) still
// apply. Writes are also sent one at a time, newest wins, so Supabase never
// ends up holding an older state than the host.

export interface SyncStamp {
  client: string;
  seq: number;
}

function makeClientId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export const SYNC_CLIENT_ID = makeClientId();

let seq = 0;

export function stampState<T extends object>(state: T, clientId: string = SYNC_CLIENT_ID): T & { _sync: SyncStamp } {
  seq += 1;
  return { ...state, _sync: { client: clientId, seq } };
}

/** True when a state that came back from Supabase was written by this tab. */
export function isOwnEcho(state: unknown, clientId: string = SYNC_CLIENT_ID): boolean {
  if (!state || typeof state !== 'object') return false;
  const stamp = (state as { _sync?: Partial<SyncStamp> })._sync;
  return Boolean(stamp && stamp.client === clientId);
}

/**
 * Serializes async writes and coalesces bursts: while one write is in flight,
 * only the newest pending value is kept, and it is sent when the first finishes.
 */
export function createLatestWriter<T>(write: (value: T) => Promise<void>) {
  let inFlight: Promise<void> | null = null;
  let pending: { value: T } | null = null;

  const drain = async (): Promise<void> => {
    while (pending) {
      const { value } = pending;
      pending = null;
      try {
        await write(value);
      } catch (error) {
        console.error('Error writing game state:', error);
      }
    }
    inFlight = null;
  };

  return (value: T): Promise<void> => {
    pending = { value };
    if (!inFlight) inFlight = drain();
    return inFlight;
  };
}
