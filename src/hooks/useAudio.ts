import { useRef, useCallback, useEffect, useState } from 'react';

export type SoundEffect = 
  | 'turn-change'
  | 'dice-roll'
  | 'hit'
  | 'miss'
  | 'explosion'
  | 'victory'
  | 'defeat'
  | 'button-click'
  | 'notification'
  | 'strategy-card'
  | 'objective-scored'
  | 'retreat'
  | 'damage';

interface AudioOptions {
  volume?: number;
  loop?: boolean;
}

// Sound file mapping (we'll use Web Audio API to generate sounds if files don't exist)
const SOUND_FILES: Record<SoundEffect, string> = {
  'turn-change': '/sounds/turn-change.mp3',
  'dice-roll': '/sounds/dice-roll.mp3',
  'hit': '/sounds/hit.mp3',
  'miss': '/sounds/miss.mp3',
  'explosion': '/sounds/explosion.mp3',
  'victory': '/sounds/victory.mp3',
  'defeat': '/sounds/defeat.mp3',
  'button-click': '/sounds/button-click.mp3',
  'notification': '/sounds/notification.mp3',
  'strategy-card': '/sounds/strategy-card.mp3',
  'objective-scored': '/sounds/objective-scored.mp3',
  'retreat': '/sounds/retreat.mp3',
  'damage': '/sounds/damage.mp3',
};

export function useAudio() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBuffersRef = useRef<Map<SoundEffect, AudioBuffer>>(new Map());
  const [isMuted, setIsMuted] = useState(() => {
    const saved = localStorage.getItem('audio-muted');
    return saved === 'true';
  });
  const [masterVolume, setMasterVolume] = useState(() => {
    const saved = localStorage.getItem('audio-volume');
    return saved ? parseFloat(saved) : 0.7;
  });

  // Initialize AudioContext
  useEffect(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    return () => {
      const ctx = audioContextRef.current;
      if (!ctx) return;
      // React StrictMode can mount/unmount twice in dev.
      // Closing an already closed AudioContext throws in some browsers.
      if (ctx.state === 'closed') {
        audioContextRef.current = null;
        return;
      }
      ctx.close().catch(() => {
        // ignore
      });
      audioContextRef.current = null;
    };
  }, []);

  // Generate synthetic sound if file doesn't exist
  const generateSound = useCallback((effect: SoundEffect): AudioBuffer | null => {
    const ctx = audioContextRef.current;
    if (!ctx) return null;

    const sampleRate = ctx.sampleRate;
    let duration = 0.2;
    let frequency = 440;
    let type: OscillatorType = 'sine';

    // Configure sound parameters based on effect
    switch (effect) {
      case 'turn-change':
        duration = 0.3;
        frequency = 523; // C5
        type = 'sine';
        break;
      case 'dice-roll':
        duration = 0.15;
        frequency = 880; // A5
        type = 'square';
        break;
      case 'hit':
        duration = 0.1;
        frequency = 1046; // C6
        type = 'triangle';
        break;
      case 'miss':
        duration = 0.1;
        frequency = 220; // A3
        type = 'sine';
        break;
      case 'explosion':
        duration = 0.5;
        frequency = 100;
        type = 'sawtooth';
        break;
      case 'victory':
        duration = 0.8;
        frequency = 659; // E5
        type = 'sine';
        break;
      case 'defeat':
        duration = 0.6;
        frequency = 196; // G3
        type = 'sine';
        break;
      case 'button-click':
        duration = 0.05;
        frequency = 800;
        type = 'square';
        break;
      case 'notification':
        duration = 0.25;
        frequency = 784; // G5
        type = 'sine';
        break;
      case 'strategy-card':
        duration = 0.4;
        frequency = 587; // D5
        type = 'triangle';
        break;
      case 'objective-scored':
        duration = 0.6;
        frequency = 698; // F5
        type = 'sine';
        break;
      case 'retreat':
        duration = 0.4;
        frequency = 330; // E4
        type = 'sine';
        break;
      case 'damage':
        duration = 0.2;
        frequency = 392; // G4
        type = 'sawtooth';
        break;
    }

    const buffer = ctx.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);

    // Generate waveform
    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-3 * t / duration); // Exponential decay
      
      let sample = 0;
      switch (type) {
        case 'sine':
          sample = Math.sin(2 * Math.PI * frequency * t);
          break;
        case 'square':
          sample = Math.sin(2 * Math.PI * frequency * t) > 0 ? 1 : -1;
          break;
        case 'triangle':
          sample = 2 * Math.abs(2 * ((frequency * t) % 1) - 1) - 1;
          break;
        case 'sawtooth':
          sample = 2 * ((frequency * t) % 1) - 1;
          break;
      }

      // Apply envelope for special effects
      if (effect === 'explosion') {
        // White noise with low-pass filter
        sample = (Math.random() * 2 - 1) * envelope;
      } else if (effect === 'victory') {
        // Major chord arpeggio
        sample = (
          Math.sin(2 * Math.PI * frequency * t) +
          Math.sin(2 * Math.PI * frequency * 1.25 * t) +
          Math.sin(2 * Math.PI * frequency * 1.5 * t)
        ) / 3;
      } else if (effect === 'defeat') {
        // Minor chord
        sample = (
          Math.sin(2 * Math.PI * frequency * t) +
          Math.sin(2 * Math.PI * frequency * 1.2 * t)
        ) / 2;
      }

      data[i] = sample * envelope * 0.3; // Scale to prevent clipping
    }

    return buffer;
  }, []);

  // Load or generate audio buffer
  const loadSound = useCallback(async (effect: SoundEffect): Promise<AudioBuffer | null> => {
    const ctx = audioContextRef.current;
    if (!ctx) return null;

    // Check if already loaded
    if (audioBuffersRef.current.has(effect)) {
      return audioBuffersRef.current.get(effect)!;
    }

    try {
      // Try to load from file
      const response = await fetch(SOUND_FILES[effect]);
      if (response.ok) {
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        audioBuffersRef.current.set(effect, audioBuffer);
        return audioBuffer;
      }
    } catch (error) {
      // File doesn't exist, use generated sound
    }

    // Generate synthetic sound
    const generatedBuffer = generateSound(effect);
    if (generatedBuffer) {
      audioBuffersRef.current.set(effect, generatedBuffer);
      return generatedBuffer;
    }

    return null;
  }, [generateSound]);

  // Play sound effect
  const play = useCallback(async (effect: SoundEffect, options: AudioOptions = {}) => {
    if (isMuted) return;

    const ctx = audioContextRef.current;
    if (!ctx) return;

    // Resume context if suspended (browser autoplay policy)
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const buffer = await loadSound(effect);
    if (!buffer) return;

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();

    source.buffer = buffer;
    source.loop = options.loop || false;
    
    const volume = (options.volume ?? 1) * masterVolume;
    gainNode.gain.value = volume;

    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    source.start(0);

    return source; // Return so caller can stop if needed
  }, [isMuted, masterVolume, loadSound]);

  // Preload common sounds
  useEffect(() => {
    const preloadSounds: SoundEffect[] = [
      'turn-change',
      'dice-roll',
      'button-click',
      'notification',
    ];

    preloadSounds.forEach(sound => loadSound(sound));
  }, [loadSound]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const newValue = !prev;
      localStorage.setItem('audio-muted', String(newValue));
      return newValue;
    });
  }, []);

  // Update volume
  const setVolume = useCallback((volume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    setMasterVolume(clampedVolume);
    localStorage.setItem('audio-volume', String(clampedVolume));
  }, []);

  return {
    play,
    isMuted,
    toggleMute,
    masterVolume,
    setVolume,
  };
}
