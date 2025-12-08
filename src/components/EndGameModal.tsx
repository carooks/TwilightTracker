import { GameState } from '../types';

interface EndGameModalProps {
  isOpen: boolean;
  gameState: GameState;
  onClose: () => void;
  onEndGame: () => void;
}

export function EndGameModal({ isOpen, gameState, onClose, onEndGame }: EndGameModalProps) {
  if (!isOpen) return null;

  // Sort players by VP (descending)
  const rankedPlayers = [...gameState.players].sort((a, b) => b.victoryPoints - a.victoryPoints);
  const winner = rankedPlayers[0];

  // Calculate game statistics
  const totalGameTime = gameState.gameStartTime ? Date.now() - gameState.gameStartTime : 0;
  const totalRounds = gameState.currentRound;
  const totalTurns = gameState.turns.length;
  const totalBattles = gameState.battles.length;
  const totalObjectives = gameState.objectives.length;

  // Calculate per-player metrics
  const playerMetrics = gameState.players.map(player => {
    const avgTurnTime = player.totalTurns > 0 ? player.totalTimeMs / player.totalTurns : 0;
    const battles = gameState.battles.filter(b => b.attackerPlayerId === player.id || b.defenderPlayerId === player.id);
    const wins = gameState.battles.filter(b => b.winnerPlayerId === player.id).length;
    const losses = gameState.battles.filter(b => b.loserPlayerId === player.id).length;
    const winRate = battles.length > 0 ? (wins / battles.length) * 100 : 0;
    
    return {
      player,
      avgTurnTime,
      battles: battles.length,
      wins,
      losses,
      winRate,
    };
  });

  // Find superlatives
  const fastestPlayer = [...playerMetrics].filter(p => p.avgTurnTime > 0).sort((a, b) => a.avgTurnTime - b.avgTurnTime)[0];
  const slowestPlayer = [...playerMetrics].filter(p => p.avgTurnTime > 0).sort((a, b) => b.avgTurnTime - a.avgTurnTime)[0];
  const mostBattles = [...playerMetrics].sort((a, b) => b.battles - a.battles)[0];
  const bestWarrior = [...playerMetrics].filter(p => p.battles > 0).sort((a, b) => b.winRate - a.winRate)[0];

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  };

  const getMedalEmoji = (index: number) => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `${index + 1}.`;
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10001,
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#0b1020',
          border: '3px solid #fbbf24',
          borderRadius: '12px',
          padding: '40px',
          maxWidth: '800px',
          width: '90%',
          maxHeight: '90vh',
          overflow: 'auto',
          boxShadow: '0 0 50px rgba(251, 191, 36, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Winner Banner */}
        <div
          style={{
            textAlign: 'center',
            marginBottom: '30px',
            padding: '30px',
            background: `linear-gradient(135deg, ${winner.color}20 0%, #0b1020 100%)`,
            border: `2px solid ${winner.color}`,
            borderRadius: '8px',
            boxShadow: `0 0 30px ${winner.color}60`,
          }}
        >
          <div style={{ fontSize: '48px', marginBottom: '10px' }}>👑</div>
          <h1 style={{ margin: '0 0 10px 0', color: '#fbbf24', fontSize: '36px', textShadow: '0 0 20px rgba(251, 191, 36, 0.5)' }}>
            Victory!
          </h1>
          <div style={{ fontSize: '28px', color: winner.color, fontWeight: 'bold', marginBottom: '5px', textShadow: `0 0 10px ${winner.color}80` }}>
            {winner.name}
          </div>
          <div style={{ fontSize: '16px', color: '#9ca3af' }}>
            {winner.faction}
          </div>
          <div style={{ fontSize: '48px', fontWeight: 'bold', color: '#fbbf24', marginTop: '15px' }}>
            {winner.victoryPoints} VP
          </div>
        </div>

        {/* Final Rankings */}
        <div style={{ marginBottom: '30px' }}>
          <h2 style={{ color: '#fbbf24', fontSize: '24px', marginBottom: '20px', textAlign: 'center' }}>
            📊 Final Rankings
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {rankedPlayers.map((player, index) => (
              <div
                key={player.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '15px 20px',
                  backgroundColor: '#111827',
                  border: `2px solid ${index === 0 ? '#fbbf24' : '#374151'}`,
                  borderLeft: `4px solid ${player.color}`,
                  borderRadius: '6px',
                  boxShadow: index === 0 ? '0 0 20px rgba(251, 191, 36, 0.3)' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flex: 1 }}>
                  <span style={{ fontSize: '24px', fontWeight: 'bold', minWidth: '40px' }}>
                    {getMedalEmoji(index)}
                  </span>
                  <div>
                    <div style={{ color: '#e5e7eb', fontSize: '18px', fontWeight: 'bold' }}>
                      {player.name}
                    </div>
                    <div style={{ color: '#9ca3af', fontSize: '14px' }}>
                      {player.faction}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: '#fbbf24', fontSize: '24px', fontWeight: 'bold' }}>
                    {player.victoryPoints} VP
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: '12px' }}>
                    {player.publicObjectivesScored} public / {player.secretObjectivesScored} secret
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Game Statistics */}
        <div style={{ marginBottom: '30px' }}>
          <h2 style={{ color: '#fbbf24', fontSize: '24px', marginBottom: '20px', textAlign: 'center' }}>
            📈 Game Statistics
          </h2>
          
          {/* Basic Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '12px',
              marginBottom: '20px',
            }}
          >
            <div
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>⏱️</div>
              <div style={{ color: '#06b6d4', fontSize: '20px', fontWeight: 'bold' }}>
                {formatTime(totalGameTime)}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Total Time</div>
            </div>
            <div
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>🔄</div>
              <div style={{ color: '#8b5cf6', fontSize: '20px', fontWeight: 'bold' }}>
                {totalRounds}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Rounds</div>
            </div>
            <div
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>🎯</div>
              <div style={{ color: '#fbbf24', fontSize: '20px', fontWeight: 'bold' }}>
                {totalTurns}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Total Turns</div>
            </div>
            <div
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>⚔️</div>
              <div style={{ color: '#dc2626', fontSize: '20px', fontWeight: 'bold' }}>
                {totalBattles}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Battles</div>
            </div>
            <div
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '6px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '28px', marginBottom: '8px' }}>📜</div>
              <div style={{ color: '#10b981', fontSize: '20px', fontWeight: 'bold' }}>
                {totalObjectives}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Objectives</div>
            </div>
          </div>

          {/* Player Superlatives */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
          }}>
            {fastestPlayer && (
              <div style={{
                padding: '15px',
                backgroundColor: '#14b8a620',
                border: '2px solid #14b8a6',
                borderRadius: '6px',
              }}>
                <div style={{ fontSize: '20px', marginBottom: '8px' }}>⚡</div>
                <div style={{ color: '#14b8a6', fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  Speed Demon
                </div>
                <div style={{ color: '#f1f5f9', fontSize: '13px' }}>
                  {fastestPlayer.player.name}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>
                  Avg: {formatTime(fastestPlayer.avgTurnTime)}/turn
                </div>
              </div>
            )}
            
            {slowestPlayer && slowestPlayer.player.id !== fastestPlayer?.player.id && (
              <div style={{
                padding: '15px',
                backgroundColor: '#8b5cf620',
                border: '2px solid #8b5cf6',
                borderRadius: '6px',
              }}>
                <div style={{ fontSize: '20px', marginBottom: '8px' }}>🤔</div>
                <div style={{ color: '#8b5cf6', fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  Deep Thinker
                </div>
                <div style={{ color: '#f1f5f9', fontSize: '13px' }}>
                  {slowestPlayer.player.name}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>
                  Avg: {formatTime(slowestPlayer.avgTurnTime)}/turn
                </div>
              </div>
            )}
            
            {bestWarrior && bestWarrior.battles > 0 && (
              <div style={{
                padding: '15px',
                backgroundColor: '#dc262620',
                border: '2px solid #dc2626',
                borderRadius: '6px',
              }}>
                <div style={{ fontSize: '20px', marginBottom: '8px' }}>🛡️</div>
                <div style={{ color: '#dc2626', fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  Top Warrior
                </div>
                <div style={{ color: '#f1f5f9', fontSize: '13px' }}>
                  {bestWarrior.player.name}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>
                  {bestWarrior.wins}W-{bestWarrior.losses}L ({bestWarrior.winRate.toFixed(0)}%)
                </div>
              </div>
            )}
            
            {mostBattles && mostBattles.battles > 0 && (
              <div style={{
                padding: '15px',
                backgroundColor: '#f97316 20',
                border: '2px solid #f97316',
                borderRadius: '6px',
              }}>
                <div style={{ fontSize: '20px', marginBottom: '8px' }}>⚔️</div>
                <div style={{ color: '#f97316', fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  Most Aggressive
                </div>
                <div style={{ color: '#f1f5f9', fontSize: '13px' }}>
                  {mostBattles.player.name}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>
                  {mostBattles.battles} battles fought
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
          <button
            onClick={onClose}
            style={{
              padding: '12px 30px',
              fontSize: '16px',
              backgroundColor: '#374151',
              color: '#e5e7eb',
              border: '1px solid #4b5563',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#4b5563';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#374151';
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => {
              if (window.confirm('Are you sure you want to end this game? All data will be cleared.')) {
                onEndGame();
              }
            }}
            style={{
              padding: '12px 30px',
              fontSize: '16px',
              backgroundColor: '#fbbf24',
              color: '#050814',
              border: '2px solid #f59e0b',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold',
              transition: 'all 0.2s',
              boxShadow: '0 0 20px rgba(251, 191, 36, 0.4)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f59e0b';
              e.currentTarget.style.boxShadow = '0 0 30px rgba(251, 191, 36, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fbbf24';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(251, 191, 36, 0.4)';
            }}
          >
            🏁 End Game & Start New
          </button>
        </div>
      </div>
    </div>
  );
}
