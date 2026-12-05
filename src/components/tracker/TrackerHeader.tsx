import { useEffect, useState } from 'react';
import type { GameState, Phase, Player } from '../../types';
import type { AuthState } from '../../hooks/useSupabaseAuth';
import { formatTime } from '../../hooks/useGameTimer';
import { SoundToggle } from '../game/SoundToggle';
import { playSfx } from '../../lib/sfx';

export interface TrackerHeaderProps {
  gameState: GameState;
  onUpdateGameState: (updates: Partial<GameState>) => void;
  onNewGame: () => void;
  auth: AuthState | undefined;
  onOpenLogin: (() => void) | undefined;
  totalGameTimeMs: number;
  speakerPlayer: Player | undefined;
  history: { length: number };
  showMetrics: boolean;
  setShowMetrics: (show: boolean) => void;
  setShowEndGameModal: (show: boolean) => void;
  setShowObjectiveLibrary: (show: boolean) => void;
  setShowQuickRef: (show: boolean) => void;
  setShowRulebook: (show: boolean) => void;
  setObjectiveLibraryContext: (ctx: { playerId: string | null; mode: 'score' | 'browse' | 'reveal' }) => void;
  handleNextRound: () => void;
  handleUndo: () => void;
  handlePhaseChange: (phase: Phase) => void;
  onShowShortcuts?: () => void;
}

export const PHASES: { id: Phase; label: string; icon: string }[] = [
  { id: 'Strategy', label: 'Strategy', icon: '♜' },
  { id: 'Action', label: 'Action', icon: '⚔' },
  { id: 'Status', label: 'Status', icon: '◎' },
  { id: 'Agenda', label: 'Agenda', icon: '⚖' },
];

export function TrackerHeader({
  gameState,
  onUpdateGameState,
  onNewGame,
  auth,
  onOpenLogin,
  totalGameTimeMs,
  speakerPlayer,
  history,
  showMetrics,
  setShowMetrics,
  setShowEndGameModal,
  setShowObjectiveLibrary,
  setShowQuickRef,
  setShowRulebook,
  setObjectiveLibraryContext,
  handleNextRound,
  handleUndo,
  handlePhaseChange,
  onShowShortcuts,
}: TrackerHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const phaseIndex = PHASES.findIndex((p) => p.id === gameState.currentPhase);
  const paused = !gameState.isGameActive;

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playSfx('back');
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const menuAction = (fn: () => void) => () => {
    setMenuOpen(false);
    fn();
  };

  const signedIn = auth?.user ? auth.profile?.display_name ?? auth.user.email : null;

  return (
    <>
      <header className="hud" aria-label="Game status">
        <div className="hud__round" aria-label={`Round ${gameState.currentRound}`}>
          <span className="hud__round-label">Round</span>
          <span className="hud__round-num" key={gameState.currentRound}>
            {gameState.currentRound}
          </span>
        </div>

        <nav className="phase-track" aria-label="Phase">
          {PHASES.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={`phase-node${i === phaseIndex ? ' is-current' : ''}${i < phaseIndex ? ' is-done' : ''}`}
              style={{ ['--phase' as string]: `var(--phase-${p.id.toLowerCase()})` }}
              onClick={() => handlePhaseChange(p.id)}
              aria-current={i === phaseIndex ? 'step' : undefined}
              title={`Go to ${p.label} phase`}
            >
              <span className="phase-node__dot" aria-hidden="true">
                {p.icon}
              </span>
              <span className="phase-node__label">{p.label}</span>
            </button>
          ))}
        </nav>

        <div className="hud__info">
          <div className={`hud__clock${paused ? ' is-paused' : ''}`} title={paused ? 'Game clock paused' : 'Game clock'}>
            <span className="hud__clock-label">{paused ? 'Paused' : 'Game Time'}</span>
            <span className="hud__clock-time">{formatTime(totalGameTimeMs)}</span>
          </div>
          <label className="hud__speaker" title="Speaker token">
            <span className="hud__speaker-icon" aria-hidden="true">♛</span>
            <span className="sr-only">Speaker</span>
            <select
              value={gameState.speakerPlayerId ?? ''}
              onChange={(e) => onUpdateGameState({ speakerPlayerId: e.target.value || null })}
              aria-label="Set speaker"
              style={{ color: speakerPlayer?.color }}
            >
              <option value="">No speaker</option>
              {gameState.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="hud__actions">
          <button onClick={handleNextRound} className="ns-button ns-button--primary" title="Advance to the next round (R)">
            Next Round ▶
          </button>
          <button onClick={() => setShowEndGameModal(true)} className="ns-button ns-button--warning" title="Finish the game and hand out awards">
            End Game
          </button>
          <SoundToggle />
          <button
            className="ns-button ns-button--icon hud__menu-btn"
            onClick={() => {
              playSfx('confirm', 0.6);
              setMenuOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            data-sfx="none"
            title="Menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span className="hud__menu-text">Menu</span>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="pause-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Game menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <div className="pause-menu__panel">
            <div className="pause-menu__head">
              <div>
                <div className="hud-label">Paused</div>
                <h2>Command Menu</h2>
              </div>
              <button className="ns-button ns-button--ghost ns-button--icon" onClick={() => setMenuOpen(false)} aria-label="Close menu" data-sfx="back">
                ✕
              </button>
            </div>
            <div className="pause-menu__grid">
              <button
                className="menu-tile"
                onClick={menuAction(() => {
                  setObjectiveLibraryContext({ playerId: null, mode: 'reveal' });
                  setShowObjectiveLibrary(true);
                })}
              >
                <span className="menu-tile__icon">◈</span>
                <span className="menu-tile__label">Objectives</span>
                <span className="menu-tile__hint">Reveal public objectives</span>
              </button>
              <button className="menu-tile" onClick={menuAction(() => setShowMetrics(!showMetrics))}>
                <span className="menu-tile__icon">▤</span>
                <span className="menu-tile__label">{showMetrics ? 'Hide Metrics' : 'Metrics'}</span>
                <span className="menu-tile__hint">Time and turn stats (M)</span>
              </button>
              <button className="menu-tile" onClick={menuAction(handleUndo)} disabled={history.length === 0}>
                <span className="menu-tile__icon">↶</span>
                <span className="menu-tile__label">Undo</span>
                <span className="menu-tile__hint">{history.length} step{history.length === 1 ? '' : 's'} available (Ctrl+Z)</span>
              </button>
              <button className="menu-tile" onClick={menuAction(() => setShowQuickRef(true))}>
                <span className="menu-tile__icon">✦</span>
                <span className="menu-tile__label">Quick Reference</span>
                <span className="menu-tile__hint">Phases and turn steps (F1)</span>
              </button>
              <button className="menu-tile" onClick={menuAction(() => setShowRulebook(true))}>
                <span className="menu-tile__icon">❖</span>
                <span className="menu-tile__label">Rulebook</span>
                <span className="menu-tile__hint">Search rules and factions (F2)</span>
              </button>
              {onShowShortcuts && (
                <button className="menu-tile" onClick={menuAction(onShowShortcuts)}>
                  <span className="menu-tile__icon">⌨</span>
                  <span className="menu-tile__label">Shortcuts</span>
                  <span className="menu-tile__hint">Keyboard controls</span>
                </button>
              )}
              {onOpenLogin && (
                <button className="menu-tile" onClick={menuAction(onOpenLogin)}>
                  <span className="menu-tile__icon">◉</span>
                  <span className="menu-tile__label">{signedIn ? 'Account' : 'Sign In'}</span>
                  <span className="menu-tile__hint">{signedIn ? `Signed in as ${signedIn}` : 'Save games and claim history'}</span>
                </button>
              )}
              <button
                className="menu-tile menu-tile--danger"
                onClick={menuAction(() => {
                  if (window.confirm('Start a new game? The current game will be lost.')) onNewGame();
                })}
              >
                <span className="menu-tile__icon">⟲</span>
                <span className="menu-tile__label">Quit to Title</span>
                <span className="menu-tile__hint">Discard this game and start over</span>
              </button>
            </div>
            <button className="ns-button ns-button--primary ns-button--xl pause-menu__resume" onClick={() => setMenuOpen(false)} data-sfx="back">
              Resume ▶
            </button>
          </div>
        </div>
      )}
    </>
  );
}
