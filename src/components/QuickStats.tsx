import { GameState } from '../types';

interface QuickStatsProps {
  gameState: GameState;
}

export function QuickStats({ gameState }: QuickStatsProps) {
  // Find leader
  const leader = [...gameState.players].sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
  
  // Find player with most battles won
  const battleWins: Record<string, number> = {};
  gameState.battles.forEach((battle) => {
    if (battle.winnerPlayerId) {
      battleWins[battle.winnerPlayerId] = (battleWins[battle.winnerPlayerId] || 0) + 1;
    }
  });
  const topWarrior = gameState.players.reduce((top, player) => {
    const wins = battleWins[player.id] || 0;
    const topWins = battleWins[top?.id] || 0;
    return wins > topWins ? player : top;
  }, gameState.players[0]);
  const warriorWins = battleWins[topWarrior?.id] || 0;

  // Find longest turn
  let longestTurn = gameState.turns.length > 0 ? gameState.turns[0] : null;
  gameState.turns.forEach((turn) => {
    if (!longestTurn || turn.durationMs > longestTurn.durationMs) {
      longestTurn = turn;
    }
  });
  const slowestPlayer = longestTurn
    ? gameState.players.find((p) => p.id === longestTurn!.playerId)
    : null;

  // Find fastest turn (excluding very short turns < 5 seconds)
  let fastestTurn = gameState.turns.find((t) => t.durationMs >= 5000) || null;
  gameState.turns.forEach((turn) => {
    if (turn.durationMs >= 5000 && (!fastestTurn || turn.durationMs < fastestTurn.durationMs)) {
      fastestTurn = turn;
    }
  });
  const fastestPlayer = fastestTurn
    ? gameState.players.find((p) => p.id === fastestTurn!.playerId)
    : null;

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '15px',
        marginBottom: '20px',
      }}
    >
      {/* Leader Card */}
      <div
        style={{
          padding: '15px',
          backgroundColor: '#0b1020',
          border: `2px solid ${leader.color}`,
          borderRadius: '8px',
          boxShadow: `0 0 15px ${leader.color}40`,
        }}
      >
        <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '5px', textTransform: 'uppercase', fontWeight: '600' }}>
          👑 Leader
        </div>
        <div style={{ fontSize: '20px', fontWeight: 'bold', color: leader.color }}>
          {leader.name}
        </div>
        <div style={{ fontSize: '14px', color: '#fbbf24', marginTop: '5px' }}>
          {leader.victoryPoints} VP
        </div>
      </div>

      {/* Top Warrior Card */}
      {warriorWins > 0 && (
        <div
          style={{
            padding: '15px',
            backgroundColor: '#0b1020',
            border: '2px solid #dc2626',
            borderRadius: '8px',
            boxShadow: '0 0 15px rgba(220, 38, 38, 0.3)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '5px', textTransform: 'uppercase', fontWeight: '600' }}>
            ⚔️ Top Warrior
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: topWarrior.color }}>
            {topWarrior.name}
          </div>
          <div style={{ fontSize: '14px', color: '#dc2626', marginTop: '5px' }}>
            {warriorWins} {warriorWins === 1 ? 'win' : 'wins'}
          </div>
        </div>
      )}

      {/* Fastest Turn Card */}
      {fastestPlayer && fastestTurn && (
        <div
          style={{
            padding: '15px',
            backgroundColor: '#0b1020',
            border: '2px solid #10b981',
            borderRadius: '8px',
            boxShadow: '0 0 15px rgba(16, 185, 129, 0.3)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '5px', textTransform: 'uppercase', fontWeight: '600' }}>
            ⚡ Speed Demon
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: fastestPlayer.color }}>
            {fastestPlayer.name}
          </div>
          <div style={{ fontSize: '14px', color: '#10b981', marginTop: '5px' }}>
            {formatTime(fastestTurn.durationMs)}
          </div>
        </div>
      )}

      {/* Slowest Turn Card */}
      {slowestPlayer && longestTurn && (
        <div
          style={{
            padding: '15px',
            backgroundColor: '#0b1020',
            border: '2px solid #f59e0b',
            borderRadius: '8px',
            boxShadow: '0 0 15px rgba(245, 158, 11, 0.3)',
          }}
        >
          <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '5px', textTransform: 'uppercase', fontWeight: '600' }}>
            🐢 Deep Thinker
          </div>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: slowestPlayer.color }}>
            {slowestPlayer.name}
          </div>
          <div style={{ fontSize: '14px', color: '#f59e0b', marginTop: '5px' }}>
            {formatTime(longestTurn.durationMs)}
          </div>
        </div>
      )}
    </div>
  );
}
