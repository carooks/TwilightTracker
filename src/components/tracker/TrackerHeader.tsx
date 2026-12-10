import type { GameState, Phase, Player } from '../../types';
import type { AuthState } from '../../hooks/useSupabaseAuth';
import { PhaseSelector } from '../PhaseSelector';
import { formatTime } from '../../hooks/useGameTimer';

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
}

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
}: TrackerHeaderProps) {
  return (
    <>
      <div
        className="ns-panel ns-fade-in tracker-header"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
>
        <div style={{ minWidth: 0, maxWidth: '100%' }}>
          <img 
            src="/9224dbde-3065-4484-8d40-f953c290859f.png" 
            alt="Nightfall Sovereigns" 
            style={{ 
              height: '60px', 
              marginBottom: '10px',
              filter: 'drop-shadow(0 0 15px rgba(251, 191, 36, 0.3))'
            }} 
          />
          <div style={{ fontSize: '18px', marginBottom: '10px', color: '#e5e7eb' }}>
            <strong>Round:</strong> {gameState.currentRound} |{' '}
            <strong>Total Time:</strong> {formatTime(totalGameTimeMs)}
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
            marginBottom: '10px',
            color: '#e5e7eb',
          }}>
            <div style={{ fontSize: '14px' }}>
              <strong>Speaker:</strong>{' '}
              <span style={{ color: speakerPlayer?.color || '#9ca3af' }}>
                {speakerPlayer ? speakerPlayer.name : '—'}
              </span>
            </div>
            <select
              value={gameState.speakerPlayerId ?? ''}
              onChange={(e) => {
                const next = e.target.value;
                onUpdateGameState({ speakerPlayerId: next ? next : null });
              }}
              style={{
                backgroundColor: '#0b1020',
                color: '#e5e7eb',
                border: '1px solid var(--ns-border-subtle)',
                borderRadius: '8px',
                padding: '8px 10px',
                fontSize: '14px',
                cursor: 'pointer',
              }}
              aria-label="Set speaker"
            >
              <option value="">— No speaker —</option>
              {gameState.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => onUpdateGameState({ speakerPlayerId: null })}
              className="ns-button ns-button--ghost"
              style={{ padding: '8px 10px', fontSize: '0.875rem' }}
              disabled={!gameState.speakerPlayerId}
              title="Clear speaker"
            >
              Clear
            </button>
          </div>

          <PhaseSelector
            currentPhase={gameState.currentPhase}
            onPhaseChange={handlePhaseChange}
          />
        </div>
        <div className="tracker-header__actions" style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'stretch', flex: '1 1 320px', maxWidth: '100%' }}>
          {/* Primary row: the two actions that change game state */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
            <button
              onClick={handleNextRound}
              className="ns-button ns-button--primary ns-glow"
              style={{ fontSize: '0.95rem' }}
            >
              ▶ Next Round
            </button>
            <button
              onClick={() => setShowEndGameModal(true)}
              className="ns-button ns-button--warning"
            >
              🏁 End Game
            </button>
          </div>

          {/* Utilities row: non-destructive helpers, plus New Game behind a visual divider */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingTop: '10px',
              borderTop: '1px solid var(--ns-border-subtle)',
            }}
          >
            <button
              onClick={() => {
                setObjectiveLibraryContext({ playerId: null, mode: 'reveal' });
                setShowObjectiveLibrary(true);
              }}
              className="ns-button"
            >
              📜 Objectives
            </button>
            <button
              onClick={() => setShowMetrics(!showMetrics)}
              className="ns-button"
            >
              {showMetrics ? '👁️ Hide' : '📊'} Metrics
            </button>
            <button
              onClick={handleUndo}
              disabled={history.length === 0}
              className="ns-button ns-button--ghost"
              title="Undo last action (Ctrl+Z)"
            >
              ↶ Undo ({history.length})
            </button>
            <button
              onClick={() => setShowQuickRef(true)}
              className="ns-button ns-button--ghost"
              title="Quick Reference (F1)"
            >
              📚 Reference
            </button>
            <button
              onClick={() => setShowRulebook(true)}
              className="ns-button ns-button--ghost"
              title="Rulebook (F2)"
            >
              📖 Rulebook
            </button>
            <span
              aria-hidden="true"
              style={{
                width: '1px',
                alignSelf: 'stretch',
                background: 'var(--ns-border-subtle)',
                margin: '0 4px',
              }}
            />
            {onOpenLogin && (
              <button
                onClick={onOpenLogin}
                className="ns-button ns-button--ghost"
                title={auth?.user ? 'Signed in — manage account' : 'Sign in to claim games & track legacy stats'}
                style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {auth?.user
                  ? `● ${auth.profile?.display_name ?? auth.user.email}`
                  : '○ Sign In'}
              </button>
            )}
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Are you sure you want to start a new game? Current game will be lost.'
                  )
                ) {
                  onNewGame();
                }
              }}
              className="ns-button ns-button--danger"
              title="Discard the current game and return to mode selection"
            >
              🔄 New Game
            </button>
          </div>
        </div>
      </div>


    </>
  );
}
