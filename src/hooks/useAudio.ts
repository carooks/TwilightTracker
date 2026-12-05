import { useMemo, useSyncExternalStore } from 'react';
import { getSfxSnapshot, playSfx, setMuted, setVolume, subscribeSfx, type Sfx } from '../lib/sfx';

export type SoundEffect = Sfx;

interface AudioOptions {
  volume?: number;
  loop?: boolean;
}

/**
 * Shared game audio. Every component gets the same engine and settings, and
 * the returned object is stable between renders (safe in effect deps).
 */
export function useAudio() {
  const snap = useSyncExternalStore(subscribeSfx, getSfxSnapshot, getSfxSnapshot);

  const actions = useMemo(
    () => ({
      play: async (effect: SoundEffect, options: AudioOptions = {}) => {
        playSfx(effect, options.volume ?? 1);
      },
      toggleMute: () => setMuted(!getSfxSnapshot().muted),
      setVolume,
    }),
    []
  );

  return useMemo(
    () => ({ ...actions, isMuted: snap.muted, masterVolume: snap.volume }),
    [actions, snap]
  );
}
