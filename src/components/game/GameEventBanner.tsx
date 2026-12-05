import { useEffect, useRef, useState } from 'react';
import type { GameState, Phase, Player } from '../../types';
import { flagshipSprite } from '../../lib/playerColors';
import { playSfx } from '../../lib/sfx';

interface BannerEvent {
  id: number;
  kind: 'round' | 'phase' | 'turn';
  title: string;
  sub: string;
  color: string;
  sprite?: string;
}

const PHASE_TAGLINE: Record<Phase, string> = {
  Strategy: 'Choose your strategy cards',
  Action: 'Take turns in initiative order',
  Status: 'Score objectives and ready up',
  Agenda: 'The Galactic Council convenes',
};

const PHASE_COLOR: Record<Phase, string> = {
  Strategy: 'var(--phase-strategy)',
  Action: 'var(--phase-action)',
  Status: 'var(--phase-status)',
  Agenda: 'var(--phase-agenda)',
};

const DURATION: Record<BannerEvent['kind'], number> = { round: 1900, phase: 1700, turn: 1500 };

interface GameEventBannerProps {
  gameState: GameState;
  activePlayer: Player | undefined;
}

/**
 * Full-width cinematic banners for "Round 2", "Action Phase" and
 * a player's turn, with sound. Never blocks clicks.
 */
export function GameEventBanner({ gameState, activePlayer }: GameEventBannerProps) {
  const [queue, setQueue] = useState<BannerEvent[]>([]);
  const activeId = gameState.currentPhase === 'Action' ? activePlayer?.id ?? null : null;
  const prev = useRef({ round: gameState.currentRound, phase: gameState.currentPhase, active: activeId });
  const nextId = useRef(1);

  useEffect(() => {
    const p = prev.current;
    const events: BannerEvent[] = [];
    if (gameState.currentRound !== p.round && gameState.currentRound > p.round) {
      events.push({
        id: nextId.current++,
        kind: 'round',
        title: `Round ${gameState.currentRound}`,
        sub: 'A new round begins',
        color: 'var(--ns-gold)',
      });
    }
    if (gameState.currentPhase !== p.phase) {
      events.push({
        id: nextId.current++,
        kind: 'phase',
        title: `${gameState.currentPhase} Phase`,
        sub: PHASE_TAGLINE[gameState.currentPhase],
        color: PHASE_COLOR[gameState.currentPhase],
      });
    }
    if (activeId && activePlayer && activeId !== p.active) {
      events.push({
        id: nextId.current++,
        kind: 'turn',
        title: activePlayer.name,
        sub: activePlayer.faction ? `${activePlayer.faction} · your turn` : 'Your turn',
        color: activePlayer.color,
        sprite: flagshipSprite(activePlayer.color),
      });
    }
    prev.current = { round: gameState.currentRound, phase: gameState.currentPhase, active: activeId };
    if (events.length) setQueue((q) => [...q, ...events].slice(-4));
  }, [gameState.currentRound, gameState.currentPhase, activeId, activePlayer]);

  const current = queue[0];

  useEffect(() => {
    if (!current) return;
    playSfx(current.kind === 'round' ? 'round' : current.kind === 'phase' ? 'phase' : 'turn');
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), DURATION[current.kind]);
    return () => window.clearTimeout(t);
  }, [current]);

  if (!current) return null;

  return (
    <div
      className={`event-banner event-banner--${current.kind}`}
      key={current.id}
      style={{ ['--ev' as string]: current.color, ['--dur' as string]: `${DURATION[current.kind]}ms` }}
      role="status"
      aria-live="polite"
    >
      <div className="event-banner__band">
        {current.sprite && <img src={current.sprite} alt="" className="event-banner__ship" />}
        <div className="event-banner__text">
          <div className="event-banner__title">{current.title}</div>
          <div className="event-banner__sub">{current.sub}</div>
        </div>
      </div>
    </div>
  );
}
