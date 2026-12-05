import type { GameState } from '../../types';

export interface ObjectiveRelayPanelProps {
  gameState: GameState;
  objectiveRelay: NonNullable<GameState['objectiveRelay']>;
  pendingObjectiveRequests: NonNullable<GameState['objectiveRelay']>['scoreRequests'];
  handleApproveObjectiveRequest: (requestId: string) => void;
  handleRejectObjectiveRequest: (requestId: string) => void;
}

export function ObjectiveRelayPanel({
  gameState,
  objectiveRelay,
  pendingObjectiveRequests,
  handleApproveObjectiveRequest,
  handleRejectObjectiveRequest,
}: ObjectiveRelayPanelProps) {
  // Nothing revealed and nothing waiting: keep the play screen clear.
  if (!(objectiveRelay.revealedObjectives?.length) && !pendingObjectiveRequests.length) return null;
  return (
    <>
      <div
        className="ns-panel"
        style={{
          marginBottom: '20px',
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ color: '#e5e7eb', fontWeight: 700 }}>
            Objective Relay
          </div>
          <div style={{ color: '#9ca3af', fontSize: '13px' }}>
            Tap objectives in the library to reveal/hide.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 360px' }}>
            <div style={{ color: '#a78bfa', fontWeight: 700, marginBottom: '6px' }}>Revealed</div>
            {objectiveRelay.revealedObjectives.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No objectives revealed.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {objectiveRelay.revealedObjectives.map((o) => (
                  <div key={o.objectiveName} style={{ color: '#e5e7eb', fontSize: '13px' }}>
                    {o.objectiveName} <span style={{ color: '#9ca3af' }}>({o.vpValue} VP, {o.type})</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ flex: '1 1 460px' }}>
            <div style={{ color: '#14b8a6', fontWeight: 700, marginBottom: '6px' }}>Pending Requests</div>
            {pendingObjectiveRequests.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No pending requests.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pendingObjectiveRequests.map((r) => {
                  const player = gameState.players.find((p) => p.id === r.playerId);
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--ns-border-subtle)',
                        backgroundColor: 'rgba(11, 16, 32, 0.6)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ color: '#e5e7eb', fontSize: '13px' }}>
                        <span style={{ color: player?.color || '#9ca3af', fontWeight: 700 }}>{player?.name || r.playerId}</span>
                        {' '}requested{' '}
                        <span style={{ fontWeight: 700 }}>{r.objectiveName}</span>
                        <span style={{ color: '#9ca3af' }}> ({r.vpValue} VP, {r.type})</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleApproveObjectiveRequest(r.id)}
                          className="ns-button ns-button--primary"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleRejectObjectiveRequest(r.id)}
                          className="ns-button ns-button--ghost"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

    </>
  );
}
