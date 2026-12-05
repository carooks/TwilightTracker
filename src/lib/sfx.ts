/**
 * Game sound effects, synthesised with the Web Audio API so no audio files are
 * needed. One shared AudioContext for the whole app; mute and volume are kept
 * in localStorage and shared by every component through subscribe().
 */

export type Sfx =
  | 'hover'
  | 'click'
  | 'back'
  | 'confirm'
  | 'start'
  | 'turn'
  | 'vp-up'
  | 'vp-down'
  | 'phase'
  | 'round'
  | 'pass'
  | 'victory'
  | 'error'
  | 'warp'
  | 'notify'
  // Older names still used by the battle screens
  | 'turn-change'
  | 'dice-roll'
  | 'hit'
  | 'miss'
  | 'explosion'
  | 'defeat'
  | 'button-click'
  | 'notification'
  | 'strategy-card'
  | 'objective-scored'
  | 'retreat'
  | 'damage';

const MUTE_KEY = 'audio-muted';
const VOLUME_KEY = 'audio-volume';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

const state = {
  muted: readBool(MUTE_KEY, false),
  volume: readNumber(VOLUME_KEY, 0.6),
};
const listeners = new Set<() => void>();

function readBool(key: string, fallback: boolean) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'true';
  } catch {
    return fallback;
  }
}

function readNumber(key: string, fallback: number) {
  try {
    const v = parseFloat(localStorage.getItem(key) ?? '');
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  } catch {
    return fallback;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function subscribeSfx(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSfxState() {
  return state;
}

let snapshot = { ...state };
export function getSfxSnapshot() {
  if (snapshot.muted !== state.muted || snapshot.volume !== state.volume) snapshot = { ...state };
  return snapshot;
}

export function setMuted(muted: boolean) {
  state.muted = muted;
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    /* private mode */
  }
  emit();
}

export function setVolume(volume: number) {
  state.volume = Math.min(1, Math.max(0, volume));
  try {
    localStorage.setItem(VOLUME_KEY, String(state.volume));
  } catch {
    /* private mode */
  }
  if (master && ctx) master.gain.setTargetAtTime(state.volume, ctx.currentTime, 0.02);
  emit();
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = state.volume;
    // Gentle limiter so stacked sounds never clip.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 8;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call from the first user gesture so later sounds can play. */
export function unlockAudio() {
  ensureContext();
}

function noise(c: AudioContext) {
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  return src;
}

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  to?: number;
  start?: number;
  dur: number;
  gain?: number;
  attack?: number;
  filter?: number;
  detune?: number;
}

function tone(c: AudioContext, out: AudioNode, o: ToneOpts) {
  const t0 = c.currentTime + (o.start ?? 0);
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = c.createGain();
  const peak = o.gain ?? 0.3;
  const attack = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  let node: AudioNode = osc;
  if (o.filter) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.filter;
    node.connect(f);
    node = f;
  }
  node.connect(g).connect(out);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.05);
}

interface NoiseOpts {
  start?: number;
  dur: number;
  from: number;
  to: number;
  gain?: number;
  q?: number;
  type?: BiquadFilterType;
}

function sweep(c: AudioContext, out: AudioNode, o: NoiseOpts) {
  const t0 = c.currentTime + (o.start ?? 0);
  const src = noise(c);
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1.2;
  f.frequency.setValueAtTime(o.from, t0);
  f.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
  const g = c.createGain();
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + o.dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  src.connect(f).connect(g).connect(out);
  src.start(t0);
  src.stop(t0 + o.dur + 0.05);
}

const NOTE = (semi: number) => 440 * 2 ** (semi / 12);

function chord(c: AudioContext, out: AudioNode, semis: number[], start: number, dur: number, gain = 0.12, type: OscillatorType = 'triangle') {
  semis.forEach((s, i) => tone(c, out, { type, freq: NOTE(s), start, dur, gain, attack: 0.01, detune: i * 3 }));
}

let lastHover = 0;

export function playSfx(name: Sfx, volume = 1) {
  if (state.muted) return;
  const c = ensureContext();
  if (!c || !master) return;
  if (name === 'hover') {
    const now = performance.now();
    if (now - lastHover < 45) return;
    lastHover = now;
  }
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(master);

  switch (name) {
    case 'hover':
      tone(c, out, { type: 'sine', freq: 2200, to: 2600, dur: 0.035, gain: 0.05 });
      break;
    case 'click':
    case 'button-click':
      tone(c, out, { type: 'square', freq: 660, dur: 0.05, gain: 0.08, filter: 2400 });
      tone(c, out, { type: 'square', freq: 990, start: 0.045, dur: 0.06, gain: 0.07, filter: 2600 });
      break;
    case 'back':
      tone(c, out, { type: 'square', freq: 740, dur: 0.05, gain: 0.07, filter: 2000 });
      tone(c, out, { type: 'square', freq: 494, start: 0.05, dur: 0.08, gain: 0.07, filter: 1600 });
      break;
    case 'confirm':
    case 'strategy-card':
      [0, 4, 7, 12].forEach((s, i) => tone(c, out, { type: 'triangle', freq: NOTE(s + 3), start: i * 0.06, dur: 0.22, gain: 0.16 }));
      break;
    case 'start':
      sweep(c, out, { from: 300, to: 5000, dur: 0.7, gain: 0.25 });
      chord(c, out, [-9, -5, -2, 3], 0.45, 1.3, 0.1, 'sawtooth');
      tone(c, out, { type: 'sine', freq: 55, to: 45, start: 0.45, dur: 1.2, gain: 0.45 });
      break;
    case 'turn':
    case 'turn-change':
      sweep(c, out, { from: 600, to: 3500, dur: 0.45, gain: 0.18 });
      tone(c, out, { type: 'triangle', freq: NOTE(7), start: 0.18, dur: 0.35, gain: 0.14 });
      tone(c, out, { type: 'triangle', freq: NOTE(14), start: 0.28, dur: 0.5, gain: 0.12 });
      break;
    case 'vp-up':
    case 'objective-scored':
      [0, 7, 12, 16, 19].forEach((s, i) =>
        tone(c, out, { type: 'sine', freq: NOTE(s + 8), start: i * 0.055, dur: 0.6, gain: 0.14 })
      );
      tone(c, out, { type: 'triangle', freq: NOTE(32), start: 0.28, dur: 0.7, gain: 0.05 });
      break;
    case 'vp-down':
      tone(c, out, { type: 'triangle', freq: NOTE(3), to: NOTE(-5), dur: 0.3, gain: 0.14 });
      break;
    case 'phase':
      tone(c, out, { type: 'sine', freq: 82, to: 70, dur: 1.4, gain: 0.5 });
      sweep(c, out, { from: 200, to: 1200, dur: 0.6, gain: 0.12, type: 'lowpass' });
      chord(c, out, [-12, -5, 0, 7], 0.05, 1.2, 0.08, 'sawtooth');
      break;
    case 'round':
      tone(c, out, { type: 'sine', freq: 65, to: 55, dur: 1.8, gain: 0.5 });
      chord(c, out, [-14, -7, -2, 5], 0, 0.5, 0.08, 'sawtooth');
      chord(c, out, [-12, -5, 0, 7], 0.45, 1.4, 0.09, 'sawtooth');
      break;
    case 'pass':
      tone(c, out, { type: 'triangle', freq: NOTE(5), dur: 0.18, gain: 0.12 });
      tone(c, out, { type: 'triangle', freq: NOTE(0), start: 0.14, dur: 0.3, gain: 0.12 });
      break;
    case 'victory':
      chord(c, out, [0, 4, 7], 0, 0.25, 0.11, 'sawtooth');
      chord(c, out, [0, 4, 7], 0.25, 0.25, 0.11, 'sawtooth');
      chord(c, out, [5, 9, 12], 0.5, 0.35, 0.11, 'sawtooth');
      chord(c, out, [7, 11, 14, 19], 0.85, 1.6, 0.12, 'sawtooth');
      tone(c, out, { type: 'sine', freq: 65, start: 0.85, dur: 1.6, gain: 0.4 });
      break;
    case 'defeat':
      chord(c, out, [-5, -2, 2], 0, 1.2, 0.1, 'sawtooth');
      break;
    case 'error':
      tone(c, out, { type: 'square', freq: 140, dur: 0.12, gain: 0.12, filter: 900 });
      tone(c, out, { type: 'square', freq: 120, start: 0.13, dur: 0.16, gain: 0.12, filter: 900 });
      break;
    case 'warp':
      sweep(c, out, { from: 180, to: 6000, dur: 0.55, gain: 0.16, q: 0.8 });
      break;
    case 'notify':
    case 'notification':
      tone(c, out, { type: 'sine', freq: NOTE(12), dur: 0.15, gain: 0.12 });
      tone(c, out, { type: 'sine', freq: NOTE(19), start: 0.1, dur: 0.3, gain: 0.12 });
      break;
    case 'dice-roll':
      for (let i = 0; i < 5; i++) sweep(c, out, { start: i * 0.05, from: 2500, to: 1800, dur: 0.05, gain: 0.15, q: 4 });
      break;
    case 'hit':
      sweep(c, out, { from: 2000, to: 200, dur: 0.25, gain: 0.3, type: 'lowpass' });
      tone(c, out, { type: 'square', freq: 220, to: 80, dur: 0.2, gain: 0.12, filter: 1200 });
      break;
    case 'miss':
      sweep(c, out, { from: 3000, to: 1200, dur: 0.2, gain: 0.08, q: 3 });
      break;
    case 'explosion':
      sweep(c, out, { from: 1200, to: 60, dur: 1.0, gain: 0.5, type: 'lowpass' });
      tone(c, out, { type: 'sine', freq: 60, to: 30, dur: 0.9, gain: 0.5 });
      break;
    case 'damage':
      tone(c, out, { type: 'sawtooth', freq: 300, to: 120, dur: 0.18, gain: 0.12, filter: 1500 });
      break;
    case 'retreat':
      sweep(c, out, { from: 3000, to: 300, dur: 0.5, gain: 0.15 });
      break;
  }
}
