import { useState } from 'react';
import { GameState, AwardAssignment } from '../types';
import { SubjectiveAwardsSurvey } from './SubjectiveAwardsSurvey';
import { subjectiveAwards, awardIcons } from '../subjectiveAwards';
import { computeAutomaticAwards, ensureAllPlayersHaveAwards, automaticAwards } from '../automaticAwards';
import { formatTime } from '../hooks/useGameTimer';

interface EndGameAwardsModalProps {
  isOpen: boolean;
  gameState: GameState;
  onClose: () => void;
  onEndGame: () => void;
}

type ModalStep = 'summary' | 'survey' | 'awards';

export function EndGameAwardsModal({
  isOpen,
  gameState,
  onClose,
  onEndGame,
}: EndGameAwardsModalProps) {
  const [step, setStep] = useState<ModalStep>('summary');
  const [allAssignments, setAllAssignments] = useState<AwardAssignment[]>([]);

  if (!isOpen) return null;

  const winner = gameState.players.reduce((max, player) => 
    player.victoryPoints > max.victoryPoints ? player : max
  );

  const totalGameTime = Date.now() - gameState.gameStartTime;

  const handleSurveyComplete = (assignments: AwardAssignment[]) => {
    // Compute automatic awards
    const autoAssignments = computeAutomaticAwards(gameState);
    
    // Merge all assignments
    const merged = [...autoAssignments, ...assignments];
    
    // Ensure every player has at least one award
    const final = ensureAllPlayersHaveAwards(gameState.players, merged);
    
    setAllAssignments(final);
    setStep('awards');
  };

  const exportAwards = () => {
    const awardData = {
      gameDate: new Date().toISOString(),
      winner: winner.name,
      finalVP: winner.victoryPoints,
      totalRounds: gameState.currentRound,
      players: gameState.players.map(p => ({
        name: p.name,
        faction: p.faction,
        vp: p.victoryPoints,
      })),
      awards: allAssignments.map(a => {
        const player = gameState.players.find(p => p.id === a.playerId);
        const award = [...subjectiveAwards, ...automaticAwards].find(aw => aw.id === a.awardId);
        return {
          awardTitle: award?.title || 'Unknown Award',
          playerName: player?.name || 'Unknown',
          reason: a.reason || '',
        };
      }),
    };

    const blob = new Blob([JSON.stringify(awardData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nightfall-sovereigns-awards-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Group awards by player
  const awardsByPlayer = new Map<string, AwardAssignment[]>();
  allAssignments.forEach(assignment => {
    if (!awardsByPlayer.has(assignment.playerId)) {
      awardsByPlayer.set(assignment.playerId, []);
    }
    awardsByPlayer.get(assignment.playerId)!.push(assignment);
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(5, 8, 20, 0.95)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '20px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#0b1020',
          border: '2px solid #fbbf24',
          borderRadius: '16px',
          padding: '40px',
          maxWidth: '900px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 0 50px rgba(251, 191, 36, 0.4)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* STEP 1: Final Summary */}
        {step === 'summary' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h1 style={{
                fontSize: '36px',
                fontWeight: 'bold',
                color: '#fbbf24',
                marginBottom: '8px',
                textShadow: '0 0 30px rgba(251, 191, 36, 0.6)',
              }}>
                🎉 Game Complete!
              </h1>
              <p style={{
                fontSize: '18px',
                color: '#94a3b8',
              }}>
                Nightfall Sovereigns - Final Results
              </p>
            </div>

            {/* Winner Section */}
            <div style={{
              backgroundColor: '#1e293b',
              border: '3px solid #fbbf24',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '24px',
              textAlign: 'center',
              boxShadow: '0 0 30px rgba(251, 191, 36, 0.3)',
            }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>
                👑
              </div>
              <h2 style={{
                fontSize: '28px',
                fontWeight: 'bold',
                color: '#fbbf24',
                marginBottom: '8px',
              }}>
                {winner.name}
              </h2>
              <p style={{
                fontSize: '18px',
                color: '#94a3b8',
                marginBottom: '12px',
              }}>
                {winner.faction}
              </p>
              <div style={{
                fontSize: '32px',
                fontWeight: 'bold',
                color: '#10b981',
              }}>
                {winner.victoryPoints} VP
              </div>
            </div>

            {/* Game Stats */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              marginBottom: '32px',
            }}>
              <div style={{
                backgroundColor: '#1e293b',
                padding: '16px',
                borderRadius: '8px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '24px', color: '#fbbf24', marginBottom: '4px' }}>
                  {gameState.currentRound}
                </div>
                <div style={{ fontSize: '14px', color: '#94a3b8' }}>
                  Total Rounds
                </div>
              </div>
              <div style={{
                backgroundColor: '#1e293b',
                padding: '16px',
                borderRadius: '8px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '24px', color: '#fbbf24', marginBottom: '4px' }}>
                  {formatTime(totalGameTime)}
                </div>
                <div style={{ fontSize: '14px', color: '#94a3b8' }}>
                  Game Duration
                </div>
              </div>
              <div style={{
                backgroundColor: '#1e293b',
                padding: '16px',
                borderRadius: '8px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '24px', color: '#fbbf24', marginBottom: '4px' }}>
                  {gameState.battles.length}
                </div>
                <div style={{ fontSize: '14px', color: '#94a3b8' }}>
                  Total Battles
                </div>
              </div>
            </div>

            {/* Final Standings */}
            <div style={{
              backgroundColor: '#1e293b',
              borderRadius: '12px',
              padding: '20px',
              marginBottom: '32px',
            }}>
              <h3 style={{
                fontSize: '20px',
                fontWeight: 'bold',
                color: '#f1f5f9',
                marginBottom: '16px',
              }}>
                Final Standings
              </h3>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}>
                {[...gameState.players]
                  .sort((a, b) => b.victoryPoints - a.victoryPoints)
                  .map((player, index) => (
                    <div
                      key={player.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        backgroundColor: '#0f172a',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        border: `2px solid ${player.color}`,
                      }}
                    >
                      <div style={{
                        fontSize: '20px',
                        fontWeight: 'bold',
                        color: '#94a3b8',
                        minWidth: '30px',
                      }}>
                        #{index + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontWeight: '600',
                          color: player.color,
                        }}>
                          {player.name}
                        </div>
                        <div style={{
                          fontSize: '12px',
                          color: '#94a3b8',
                        }}>
                          {player.faction}
                        </div>
                      </div>
                      <div style={{
                        fontSize: '20px',
                        fontWeight: 'bold',
                        color: '#fbbf24',
                      }}>
                        {player.victoryPoints} VP
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <button
              onClick={() => setStep('survey')}
              style={{
                width: '100%',
                backgroundColor: '#fbbf24',
                color: '#050814',
                border: '2px solid #fbbf24',
                borderRadius: '12px',
                padding: '16px',
                fontSize: '18px',
                fontWeight: 'bold',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: '0 0 20px rgba(251, 191, 36, 0.3)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f59e0b';
                e.currentTarget.style.boxShadow = '0 0 30px rgba(251, 191, 36, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#fbbf24';
                e.currentTarget.style.boxShadow = '0 0 20px rgba(251, 191, 36, 0.3)';
              }}
            >
              Continue to Awards Survey →
            </button>
          </>
        )}

        {/* STEP 2: Subjective Awards Survey */}
        {step === 'survey' && (
          <SubjectiveAwardsSurvey
            players={gameState.players}
            awards={subjectiveAwards}
            onComplete={handleSurveyComplete}
          />
        )}

        {/* STEP 3: Final Awards Display */}
        {step === 'awards' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h1 style={{
                fontSize: '36px',
                fontWeight: 'bold',
                color: '#fbbf24',
                marginBottom: '8px',
                textShadow: '0 0 30px rgba(251, 191, 36, 0.6)',
              }}>
                🏆 Final Awards Dossier
              </h1>
              <p style={{
                fontSize: '18px',
                color: '#94a3b8',
              }}>
                GoldenEye-Style End Game Report
              </p>
            </div>

            {/* Awards by Player */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '24px',
              marginBottom: '32px',
              maxHeight: '60vh',
              overflowY: 'auto',
              paddingRight: '8px',
            }}>
              {gameState.players.map(player => {
                const playerAwards = awardsByPlayer.get(player.id) || [];
                if (playerAwards.length === 0) return null;

                return (
                  <div
                    key={player.id}
                    style={{
                      backgroundColor: '#1e293b',
                      border: `3px solid ${player.color}`,
                      borderRadius: '12px',
                      padding: '20px',
                      boxShadow: `0 0 20px ${player.color}40`,
                    }}
                  >
                    {/* Player Header */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      marginBottom: '16px',
                      paddingBottom: '16px',
                      borderBottom: '2px solid #334155',
                    }}>
                      <div style={{
                        fontSize: '36px',
                        backgroundColor: player.color + '20',
                        padding: '8px',
                        borderRadius: '8px',
                      }}>
                        🎖️
                      </div>
                      <div style={{ flex: 1 }}>
                        <h3 style={{
                          fontSize: '22px',
                          fontWeight: 'bold',
                          color: player.color,
                          marginBottom: '4px',
                        }}>
                          {player.name}
                        </h3>
                        <p style={{
                          fontSize: '14px',
                          color: '#94a3b8',
                        }}>
                          {player.faction} • {player.victoryPoints} VP
                        </p>
                      </div>
                      <div style={{
                        fontSize: '20px',
                        fontWeight: 'bold',
                        color: '#fbbf24',
                      }}>
                        {playerAwards.length} {playerAwards.length === 1 ? 'Award' : 'Awards'}
                      </div>
                    </div>

                    {/* Awards List */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}>
                      {playerAwards.map(assignment => {
                        const award = [...subjectiveAwards, ...automaticAwards, {
                          id: 'participant',
                          title: 'Galactic Participant',
                          description: 'Made it through the game',
                          type: 'auto' as const,
                        }].find(a => a.id === assignment.awardId);

                        if (!award) return null;

                        return (
                          <div
                            key={assignment.awardId}
                            style={{
                              backgroundColor: '#0f172a',
                              padding: '12px 16px',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '12px',
                            }}
                          >
                            <span style={{ fontSize: '28px' }}>
                              {awardIcons[award.id] || '🏆'}
                            </span>
                            <div style={{ flex: 1 }}>
                              <div style={{
                                fontWeight: '600',
                                color: '#f1f5f9',
                                marginBottom: '2px',
                              }}>
                                {award.title}
                              </div>
                              {assignment.reason && (
                                <div style={{
                                  fontSize: '12px',
                                  color: '#fbbf24',
                                  fontStyle: 'italic',
                                }}>
                                  {assignment.reason}
                                </div>
                              )}
                            </div>
                            <div style={{
                              fontSize: '12px',
                              color: '#64748b',
                              backgroundColor: award.type === 'subjective' ? '#8b5cf620' : '#06b6d420',
                              padding: '4px 8px',
                              borderRadius: '4px',
                            }}>
                              {award.type === 'subjective' ? 'Voted' : 'Auto'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div style={{
              display: 'flex',
              gap: '12px',
              paddingTop: '24px',
              borderTop: '2px solid #334155',
            }}>
              <button
                onClick={exportAwards}
                style={{
                  flex: 1,
                  backgroundColor: '#2563eb',
                  color: 'white',
                  border: '2px solid #2563eb',
                  borderRadius: '12px',
                  padding: '16px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#1d4ed8';
                  e.currentTarget.style.boxShadow = '0 0 20px rgba(37, 99, 235, 0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#2563eb';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                📥 Export Awards
              </button>
              <button
                onClick={() => {
                  if (window.confirm('Start a new game? Current game data will be cleared.')) {
                    onEndGame();
                    onClose();
                  }
                }}
                style={{
                  flex: 1,
                  backgroundColor: '#dc2626',
                  color: 'white',
                  border: '2px solid #dc2626',
                  borderRadius: '12px',
                  padding: '16px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#b91c1c';
                  e.currentTarget.style.boxShadow = '0 0 20px rgba(220, 38, 38, 0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#dc2626';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                🎲 New Game
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
