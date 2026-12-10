import { useState } from 'react';

export interface ResumeInfo {
  round: number;
  playerCount: number;
}

interface ModeSelectionProps {
  onSelectMode: (mode: 'solo' | 'host' | 'join' | 'metrics') => void;
  resumeInfo?: ResumeInfo | null;
  onResume?: () => void;
  onDiscardResume?: () => void;
  onOpenLogin?: () => void;
  signedInLabel?: string | null;
}

export function ModeSelection({
  onSelectMode,
  resumeInfo,
  onResume,
  onDiscardResume,
  onOpenLogin,
  signedInLabel,
}: ModeSelectionProps) {
  const [hoveredMode, setHoveredMode] = useState<string | null>(null);

  const modes = [
    {
      id: 'solo',
      title: '🖥️ Solo Mode',
      description: 'Track your game on this device only',
      color: 'var(--phase-strategy)',
    },
    {
      id: 'host',
      title: '🎮 Host Game',
      description: 'Create a multiplayer room with QR code',
      color: 'var(--phase-status)',
    },
    {
      id: 'join',
      title: '📱 Join Game',
      description: 'Join an existing room with a code',
      color: 'var(--phase-action)',
    },
    {
      id: 'metrics',
      title: '📈 Metrics',
      description: 'Log completed games and view your history',
      color: 'var(--phase-agenda)',
    },
  ];

  return (
    <div className="mode-selection" role="main" aria-label="Mode selection">
      <div className="mode-selection__content">
        {onOpenLogin && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginBottom: 12,
            }}
          >
            <button
              type="button"
              onClick={onOpenLogin}
              className="ns-button ns-button--ghost"
              style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={signedInLabel ? 'Manage your account' : 'Sign in to save & claim legacy games'}
            >
              {signedInLabel ? `● ${signedInLabel}` : '○ Sign In'}
            </button>
          </div>
        )}
        <div className="mode-selection__header" aria-hidden="true">
          <div className="mode-selection__title">Choose Mode</div>
        </div>

        {resumeInfo && onResume && (
          <div
            role="region"
            aria-label="Resume saved game"
            className="ns-panel"
            style={{
              marginBottom: '16px',
              padding: '12px 18px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ minWidth: '220px' }}>
              <div className="hud-label" style={{ marginBottom: '10px' }}>
                // Save Detected
              </div>
              <div
                style={{
                  fontFamily: 'var(--ns-font-mono)',
                  fontSize: '1rem',
                  color: 'var(--ns-accent-cyan)',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  marginBottom: '4px',
                }}
              >
                Resume last game?
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--ns-text-muted)' }}>
                Round {resumeInfo.round} &middot; {resumeInfo.playerCount} players
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={onResume}
                className="ns-button ns-button--primary"
              >
                ▶ Resume
              </button>
              {onDiscardResume && (
                <button
                  type="button"
                  onClick={onDiscardResume}
                  className="ns-button ns-button--ghost"
                >
                  Discard
                </button>
              )}
            </div>
          </div>
        )}

        <div className="mode-selection__grid" role="list" aria-label="Available modes">
          {modes.map((mode) => {
            const isHovered = hoveredMode === mode.id;
            const isPrimary = mode.id === 'host';

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id as any)}
                onMouseEnter={() => setHoveredMode(mode.id)}
                onMouseLeave={() => setHoveredMode(null)}
                className={`mode-card${isPrimary ? ' mode-card--primary' : ''}${isHovered ? ' mode-card--hover' : ''}`}
                style={{
                  borderColor: mode.color,
                }}
                aria-label={mode.title.replace(/^[^A-Za-z0-9]+\s*/, '')}
              >
                <div className="mode-card__title" style={{ color: mode.color }}>
                  {mode.title}
                </div>
                <div className="mode-card__desc">{mode.description}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
