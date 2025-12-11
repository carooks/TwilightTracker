import { useState } from 'react';
import { Player, AwardDefinition, AwardAssignment } from '../types';
import { awardIcons } from '../subjectiveAwards';

interface SubjectiveAwardsSurveyProps {
  players: Player[];
  awards: AwardDefinition[];
  onComplete: (assignments: AwardAssignment[]) => void;
}

export function SubjectiveAwardsSurvey({
  players,
  awards,
  onComplete,
}: SubjectiveAwardsSurveyProps) {
  const [assignments, setAssignments] = useState<Record<string, AwardAssignment>>({});

  const handlePlayerSelect = (awardId: string, playerId: string) => {
    setAssignments(prev => {
      // If clearing selection, just remove it
      if (!playerId) {
        const updated = { ...prev };
        delete updated[awardId];
        return updated;
      }

      return {
        ...prev,
        [awardId]: {
          awardId,
          playerId,
          reason: prev[awardId]?.reason || '',
        },
      };
    });
  };

  const handleReasonChange = (awardId: string, reason: string) => {
    setAssignments(prev => ({
      ...prev,
      [awardId]: {
        ...prev[awardId],
        awardId,
        playerId: prev[awardId]?.playerId || '',
        reason,
      },
    }));
  };

  // Get set of assigned player IDs
  const assignedPlayerIds = new Set(
    Object.values(assignments).map(a => a.playerId).filter(Boolean)
  );

  // Check if all players have been assigned exactly one award
  const allPlayersAssigned = players.every(player => assignedPlayerIds.has(player.id));

  // Get available players for each award dropdown
  const getAvailablePlayers = (awardId: string) => {
    const currentSelection = assignments[awardId]?.playerId;
    return players.filter(player => 
      !assignedPlayerIds.has(player.id) || player.id === currentSelection
    );
  };

  const handleContinue = () => {
    // Only return awards that were actually assigned
    const assignmentsArray = awards
      .map(award => assignments[award.id])
      .filter(assignment => assignment && assignment.playerId);
    onComplete(assignmentsArray);
  };

  return (
    <div style={{
      maxHeight: '70vh',
      overflowY: 'auto',
      paddingRight: '8px',
    }}>
      <div style={{
        marginBottom: '24px',
        textAlign: 'center',
      }}>
        <h2 style={{
          fontSize: '28px',
          fontWeight: 'bold',
          color: '#fbbf24',
          marginBottom: '12px',
          textShadow: '0 0 20px rgba(251, 191, 36, 0.5)',
        }}>
          🏆 Subjective Awards Survey
        </h2>
        <p style={{
          color: '#94a3b8',
          fontSize: '16px',
        }}>
          Vote as a group on these hilarious end-game awards
        </p>
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}>
        {awards.map((award, index) => (
          <div
            key={award.id}
            style={{
              backgroundColor: '#1e293b',
              border: '2px solid #334155',
              borderRadius: '12px',
              padding: '20px',
              transition: 'all 0.2s',
            }}
          >
            {/* Award Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '12px',
            }}>
              <span style={{ fontSize: '32px' }}>
                {awardIcons[award.id] || '🏆'}
              </span>
              <div style={{ flex: 1 }}>
                <h3 style={{
                  fontSize: '18px',
                  fontWeight: 'bold',
                  color: '#f1f5f9',
                  marginBottom: '4px',
                }}>
                  {index + 1}. {award.title}
                </h3>
                <p style={{
                  fontSize: '14px',
                  color: '#fbbf24',
                  fontStyle: 'italic',
                }}>
                  {award.description}
                </p>
              </div>
            </div>

            {/* Player Selection */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr',
              gap: '12px',
            }}>
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#94a3b8',
                  marginBottom: '6px',
                }}>
                  Award this to:
                </label>
                <select
                  value={assignments[award.id]?.playerId || ''}
                  onChange={(e) => handlePlayerSelect(award.id, e.target.value)}
                  style={{
                    width: '100%',
                    backgroundColor: '#0f172a',
                    color: '#f1f5f9',
                    border: '2px solid #475569',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '16px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <option value="">Skip this award</option>
                  {getAvailablePlayers(award.id).map(player => (
                    <option key={player.id} value={player.id}>
                      {player.name} ({player.faction})
                    </option>
                  ))}
                </select>
              </div>

              {/* Optional Reason */}
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#94a3b8',
                  marginBottom: '6px',
                }}>
                  Reason (optional):
                </label>
                <input
                  type="text"
                  placeholder="e.g., 'Downed 6 beers during round 3'"
                  value={assignments[award.id]?.reason || ''}
                  onChange={(e) => handleReasonChange(award.id, e.target.value)}
                  style={{
                    width: '100%',
                    backgroundColor: '#0f172a',
                    color: '#f1f5f9',
                    border: '2px solid #475569',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Continue Button */}
      <div style={{
        marginTop: '32px',
        paddingTop: '24px',
        borderTop: '2px solid #334155',
      }}>
        {!allPlayersAssigned && (
          <p style={{
            textAlign: 'center',
            color: '#fbbf24',
            fontSize: '14px',
            marginBottom: '16px',
            fontStyle: 'italic',
          }}>
            ⚠️ Each player must receive exactly one award ({assignedPlayerIds.size}/{players.length} players assigned)
          </p>
        )}

        <button
          onClick={handleContinue}
          disabled={!allPlayersAssigned}
          style={{
            width: '100%',
            backgroundColor: allPlayersAssigned ? '#10b981' : '#334155',
            color: allPlayersAssigned ? 'white' : '#64748b',
            border: `2px solid ${allPlayersAssigned ? '#10b981' : '#334155'}`,
            borderRadius: '12px',
            padding: '16px',
            fontSize: '18px',
            fontWeight: 'bold',
            cursor: allPlayersAssigned ? 'pointer' : 'not-allowed',
            transition: 'all 0.2s',
            boxShadow: allPlayersAssigned ? '0 0 20px rgba(16, 185, 129, 0.3)' : 'none',
          }}
          onMouseEnter={(e) => {
            if (allPlayersAssigned) {
              e.currentTarget.style.backgroundColor = '#059669';
              e.currentTarget.style.boxShadow = '0 0 30px rgba(16, 185, 129, 0.5)';
            }
          }}
          onMouseLeave={(e) => {
            if (allPlayersAssigned) {
              e.currentTarget.style.backgroundColor = '#10b981';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.3)';
            }
          }}
        >
          {allPlayersAssigned ? 'Continue to Awards →' : `Each player must receive one award`}
        </button>
      </div>
    </div>
  );
}
