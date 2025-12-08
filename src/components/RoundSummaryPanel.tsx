import { useState } from 'react';
import { GameState } from '../types';
import { getRoundSummaries, formatSeconds } from '../utils/roundSummaries';
import { formatTime } from '../hooks/useGameTimer';

interface RoundSummaryPanelProps {
  gameState: GameState;
}

export function RoundSummaryPanel({ gameState }: RoundSummaryPanelProps) {
  const [expandedRound, setExpandedRound] = useState<number | null>(null);
  const summaries = getRoundSummaries(gameState);

  const getPlayerColor = (playerId: string) => {
    return gameState.players.find((p) => p.id === playerId)?.color || '#9ca3af';
  };

  if (summaries.length === 0 || summaries.every((s) => s.turnCount === 0)) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: '#9ca3af' }}>
        {/* TODO: Replace with real asset when available */}
        {/* <img src="/assets/icon-round-summary.svg" alt="Round Summary" style={{ width: '64px', height: '64px', opacity: 0.5, marginBottom: '20px' }} /> */}
        <h2 style={{ color: '#d1d5db' }}>No Round Data Yet</h2>
        <p>Start playing and completing turns to see round-by-round summaries!</p>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ color: '#f9fafb', marginBottom: '20px' }}>
        Round Summaries
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        {summaries.map((summary) => {
          const isExpanded = expandedRound === summary.roundNumber;
          const roundTurns = gameState.turns.filter(
            (t) => t.roundNumber === summary.roundNumber
          );
          const roundBattles = gameState.battles.filter(
            (b) => b.roundNumber === summary.roundNumber
          );

          return (
            <div
              key={summary.roundNumber}
              style={{
                backgroundColor: '#111827',
                border: '1px solid #1f2937',
                borderRadius: '8px',
                overflow: 'hidden',
              }}
            >
              {/* Summary Header */}
              <div
                onClick={() =>
                  setExpandedRound(isExpanded ? null : summary.roundNumber)
                }
                style={{
                  padding: '20px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#1f2937';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '15px',
                  }}
                >
                  <h3 style={{ margin: 0, color: '#f9fafb' }}>
                    Round {summary.roundNumber}
                  </h3>
                  <div style={{ color: '#9ca3af', fontSize: '14px' }}>
                    {isExpanded ? '▼' : '▶'} Click to expand
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '15px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Total Duration
                    </div>
                    <div style={{ fontSize: '18px', color: '#e5e7eb' }}>
                      {formatTime(summary.totalDurationSeconds * 1000)}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Average Turn
                    </div>
                    <div style={{ fontSize: '18px', color: '#e5e7eb' }}>
                      {formatSeconds(summary.averageTurnDurationSeconds)}
                    </div>
                  </div>

                  {summary.fastestTurn && (
                    <div>
                      <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                        ⚡ Fastest Turn
                      </div>
                      <div
                        style={{
                          fontSize: '16px',
                          color: getPlayerColor(summary.fastestTurn.playerId),
                        }}
                      >
                        {summary.fastestTurn.playerName}
                      </div>
                      <div style={{ fontSize: '14px', color: '#6ee7b7' }}>
                        {formatSeconds(summary.fastestTurn.durationSeconds)}
                      </div>
                    </div>
                  )}

                  {summary.slowestTurn && (
                    <div>
                      <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                        🐢 Tank of the Round
                      </div>
                      <div
                        style={{
                          fontSize: '16px',
                          color: getPlayerColor(summary.slowestTurn.playerId),
                        }}
                      >
                        {summary.slowestTurn.playerName}
                      </div>
                      <div style={{ fontSize: '14px', color: '#fbbf24' }}>
                        {formatSeconds(summary.slowestTurn.durationSeconds)}
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      Turns / Battles
                    </div>
                    <div style={{ fontSize: '18px', color: '#e5e7eb' }}>
                      {summary.turnCount} / {summary.battleCount}
                    </div>
                  </div>
                </div>
              </div>

              {/* Expanded Details */}
              {isExpanded && (
                <div
                  style={{
                    borderTop: '1px solid #1f2937',
                    padding: '20px',
                    backgroundColor: '#0f172a',
                  }}
                >
                  {/* Turn Details */}
                  {roundTurns.length > 0 && (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ color: '#d1d5db', marginBottom: '10px' }}>
                        All Turns ({roundTurns.length})
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {roundTurns.map((turn) => {
                          const player = gameState.players.find(
                            (p) => p.id === turn.playerId
                          );
                          return (
                            <div
                              key={turn.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                backgroundColor: '#111827',
                                border: '1px solid #374151',
                                borderRadius: '4px',
                              }}
                            >
                              <div
                                style={{
                                  color: player?.color || '#9ca3af',
                                  fontWeight: 'bold',
                                }}
                              >
                                {player?.name || 'Unknown'}
                              </div>
                              <div style={{ color: '#9ca3af' }}>
                                {turn.phase}
                              </div>
                              <div style={{ color: '#d1d5db' }}>
                                {formatSeconds(turn.durationMs / 1000)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Battle Details */}
                  {roundBattles.length > 0 && (
                    <div>
                      <h4 style={{ color: '#d1d5db', marginBottom: '10px' }}>
                        {/* TODO: Replace with real asset when available */}
                        {/* <img src="/assets/icon-battle.svg" alt="Battle" style={{ width: '16px', height: '16px', marginRight: '8px' }} /> */}
                        Battles ({roundBattles.length})
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {roundBattles.map((battle) => {
                          const attacker = gameState.players.find(
                            (p) => p.id === battle.attackerPlayerId
                          );
                          const defender = gameState.players.find(
                            (p) => p.id === battle.defenderPlayerId
                          );
                          const winner = gameState.players.find(
                            (p) => p.id === battle.winnerPlayerId
                          );

                          return (
                            <div
                              key={battle.id}
                              style={{
                                padding: '10px 12px',
                                backgroundColor: '#111827',
                                border: '1px solid #7f1d1d',
                                borderRadius: '4px',
                              }}
                            >
                              <div style={{ marginBottom: '5px', color: '#9ca3af', fontSize: '13px' }}>
                                {battle.location} • {battle.phase}
                              </div>
                              <div style={{ fontSize: '14px' }}>
                                <span style={{ color: attacker?.color }}>
                                  {attacker?.name}
                                </span>
                                {' vs '}
                                <span style={{ color: defender?.color }}>
                                  {defender?.name}
                                </span>
                              </div>
                              <div style={{ marginTop: '5px', color: '#10b981', fontSize: '13px' }}>
                                Winner: {winner?.name} 🏆
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
