import { Battle, Player } from '../types';

interface BattleDetailViewProps {
  battle: Battle;
  players: Player[];
  onBack: () => void;
  onEdit?: () => void;
}

export function BattleDetailView({
  battle,
  players,
  onBack,
  onEdit,
}: BattleDetailViewProps) {
  const getPlayer = (playerId: string) => {
    return players.find((p) => p.id === playerId);
  };

  const attacker = getPlayer(battle.attackerPlayerId);
  const defender = getPlayer(battle.defenderPlayerId);
  const winner = getPlayer(battle.winnerPlayerId);

  return (
    <div>
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <button
          onClick={onBack}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#374151',
            color: '#e5e7eb',
            border: '1px solid #4b5563',
            borderRadius: '5px',
            cursor: 'pointer',
          }}
        >
          ← Back to Battles
        </button>
        {onEdit && (
          <button
            onClick={onEdit}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
            }}
          >
            Edit Battle
          </button>
        )}
      </div>

      <div
        style={{
          backgroundColor: '#111827',
          border: '1px solid #1f2937',
          borderRadius: '8px',
          padding: '30px',
        }}
      >
        {/* Header */}
        <div
          style={{
            borderBottom: '2px solid #374151',
            paddingBottom: '20px',
            marginBottom: '30px',
          }}
        >
          <h2 style={{ margin: 0, marginBottom: '10px', color: '#f9fafb' }}>
            Battle at {battle.location}
          </h2>
          <div style={{ color: '#9ca3af', fontSize: '14px' }}>
            Round {battle.roundNumber} • {battle.phase} Phase
          </div>
        </div>

        {/* Combatants */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '30px',
            marginBottom: '30px',
          }}
        >
          {/* Attacker */}
          <div
            style={{
              backgroundColor: '#0f172a',
              border: `2px solid ${attacker?.color || '#374151'}`,
              borderRadius: '8px',
              padding: '20px',
            }}
          >
            <div
              style={{
                fontSize: '12px',
                color: '#9ca3af',
                marginBottom: '5px',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              Attacker
            </div>
            <h3
              style={{
                margin: 0,
                marginBottom: '5px',
                color: attacker?.color || '#f9fafb',
              }}
            >
              {attacker?.name || 'Unknown'}
            </h3>
            <div style={{ color: '#9ca3af', fontSize: '14px' }}>
              {attacker?.faction}
            </div>

            {battle.attackerUnitsBefore && (
              <div style={{ marginTop: '15px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#9ca3af',
                    marginBottom: '5px',
                  }}
                >
                  Units Before:
                </div>
                <div style={{ color: '#e5e7eb', whiteSpace: 'pre-wrap' }}>
                  {battle.attackerUnitsBefore}
                </div>
              </div>
            )}

            {battle.attackerUnitsAfter && (
              <div style={{ marginTop: '15px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#9ca3af',
                    marginBottom: '5px',
                  }}
                >
                  Units After:
                </div>
                <div style={{ color: '#e5e7eb', whiteSpace: 'pre-wrap' }}>
                  {battle.attackerUnitsAfter}
                </div>
              </div>
            )}

            {battle.attackerLossesSummary && (
              <div
                style={{
                  marginTop: '15px',
                  padding: '10px',
                  backgroundColor: '#7f1d1d',
                  borderRadius: '5px',
                  border: '1px solid #991b1b',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    color: '#fca5a5',
                    marginBottom: '5px',
                  }}
                >
                  Losses:
                </div>
                <div style={{ color: '#fecaca' }}>
                  {battle.attackerLossesSummary}
                </div>
              </div>
            )}
          </div>

          {/* Defender */}
          <div
            style={{
              backgroundColor: '#0f172a',
              border: `2px solid ${defender?.color || '#374151'}`,
              borderRadius: '8px',
              padding: '20px',
            }}
          >
            <div
              style={{
                fontSize: '12px',
                color: '#9ca3af',
                marginBottom: '5px',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              Defender
            </div>
            <h3
              style={{
                margin: 0,
                marginBottom: '5px',
                color: defender?.color || '#f9fafb',
              }}
            >
              {defender?.name || 'Unknown'}
            </h3>
            <div style={{ color: '#9ca3af', fontSize: '14px' }}>
              {defender?.faction}
            </div>

            {battle.defenderUnitsBefore && (
              <div style={{ marginTop: '15px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#9ca3af',
                    marginBottom: '5px',
                  }}
                >
                  Units Before:
                </div>
                <div style={{ color: '#e5e7eb', whiteSpace: 'pre-wrap' }}>
                  {battle.defenderUnitsBefore}
                </div>
              </div>
            )}

            {battle.defenderUnitsAfter && (
              <div style={{ marginTop: '15px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#9ca3af',
                    marginBottom: '5px',
                  }}
                >
                  Units After:
                </div>
                <div style={{ color: '#e5e7eb', whiteSpace: 'pre-wrap' }}>
                  {battle.defenderUnitsAfter}
                </div>
              </div>
            )}

            {battle.defenderLossesSummary && (
              <div
                style={{
                  marginTop: '15px',
                  padding: '10px',
                  backgroundColor: '#7f1d1d',
                  borderRadius: '5px',
                  border: '1px solid #991b1b',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    color: '#fca5a5',
                    marginBottom: '5px',
                  }}
                >
                  Losses:
                </div>
                <div style={{ color: '#fecaca' }}>
                  {battle.defenderLossesSummary}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Winner Banner */}
        <div
          style={{
            padding: '15px',
            backgroundColor: '#064e3b',
            border: '2px solid #10b981',
            borderRadius: '8px',
            marginBottom: '20px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '14px', color: '#6ee7b7', marginBottom: '5px' }}>
            🏆 VICTOR
          </div>
          <div style={{ fontSize: '20px', color: '#10b981', fontWeight: 'bold' }}>
            {winner?.name || 'Unknown'} ({winner?.faction})
          </div>
        </div>

        {/* Key Events */}
        {battle.keyEvents && battle.keyEvents.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <h4 style={{ color: '#f9fafb', marginBottom: '10px' }}>
              Key Events
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {battle.keyEvents.map((event, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '6px 12px',
                    backgroundColor: '#1e40af',
                    border: '1px solid #3b82f6',
                    borderRadius: '15px',
                    fontSize: '13px',
                    color: '#93c5fd',
                  }}
                >
                  {event}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {battle.notes && (
          <div>
            <h4 style={{ color: '#f9fafb', marginBottom: '10px' }}>Notes</h4>
            <div
              style={{
                padding: '15px',
                backgroundColor: '#0f172a',
                border: '1px solid #1f2937',
                borderRadius: '5px',
                color: '#d1d5db',
                whiteSpace: 'pre-wrap',
              }}
            >
              {battle.notes}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
