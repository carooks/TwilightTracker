import type { GameState } from '../../types';

export interface ObjectivesLogProps {
  gameState: GameState;
}

/** Newest-first list of every objective scored this game. */
export function ObjectivesLog({ gameState }: ObjectivesLogProps) {
  return (
    <div className="ns-panel" style={{ marginTop: '24px' }}>
      <div className="hud-label" style={{ marginBottom: '10px' }}>
        // Objectives Log
      </div>
      {gameState.objectives.length === 0 ? (
        <p style={{ color: 'var(--ns-text-muted)', margin: 0 }}>No objectives scored yet</p>
      ) : (
        <div style={{ maxHeight: '300px', overflow: 'auto' }}>
          {[...gameState.objectives].reverse().map((obj) => {
            const player = gameState.players.find((p) => p.id === obj.playerId);
            if (!player) return null;
            const isPublic = obj.type === 'public';
            const accent = isPublic ? 'var(--ns-accent-cyan)' : 'var(--ns-accent-amber)';
            return (
              <div
                key={obj.id}
                style={{
                  padding: '10px 12px',
                  marginBottom: '8px',
                  background: 'var(--ns-bg-inset)',
                  borderLeft: `3px solid ${accent}`,
                  color: 'var(--ns-text-main)',
                }}
              >
                <strong>Round {obj.roundScored}</strong> – <span style={{ color: player.color }}>{player.name}</span> (
                {player.faction}) scored{' '}
                <strong style={{ color: accent }}>
                  {isPublic ? 'Public' : 'Secret'}: {obj.name}
                </strong>{' '}
                (+{obj.vpValue} VP)
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
