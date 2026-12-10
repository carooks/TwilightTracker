import type { GameState } from '../../types';
import { QuickStats } from '../QuickStats';
import { formatTime } from '../../hooks/useGameTimer';

export interface GameMetricsPanelProps {
  gameState: GameState;
  totalGameTimeMs: number;
  totalTableTime: number;
}

export function GameMetricsPanel({
  gameState,
  totalGameTimeMs,
  totalTableTime,
}: GameMetricsPanelProps) {
  return (
    <>
        <div
          style={{
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
            marginBottom: '20px',
          }}
        >
          <h2 style={{ marginTop: 0, color: '#e5e7eb' }}>Game Metrics</h2>

          {/* Quick Stats Dashboard */}
          <div style={{ marginBottom: '16px' }}>
            <QuickStats gameState={gameState} />
          </div>

          <div style={{ marginBottom: '15px', color: '#9ca3af' }}>
            <strong style={{ color: '#fbbf24' }}>Total Game Time:</strong> {formatTime(totalGameTimeMs)}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#1f2937', color: 'white' }}>
                <th style={{ padding: '10px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Player</th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  Total Time
                </th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  Avg Turn
                </th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  % of Table Time
                </th>
              </tr>
            </thead>
            <tbody>
              {gameState.players.map((player) => {
                const percentage =
                  totalTableTime > 0
                    ? ((player.totalTimeMs / totalTableTime) * 100).toFixed(1)
                    : '0.0';
                const avgTurn =
                  player.totalTurns > 0
                    ? player.totalTimeMs / player.totalTurns
                    : 0;

                return (
                  <tr key={player.id} style={{ backgroundColor: '#111827' }}>
                    <td style={{ padding: '10px', borderBottom: '1px solid #374151', color: '#e5e7eb' }}>
                      {player.name}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#9ca3af',
                      }}
                    >
                      {formatTime(player.totalTimeMs)}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#9ca3af',
                      }}
                    >
                      {formatTime(avgTurn)}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#06b6d4',
                      }}
                    >
                      {percentage}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
    </>
  );
}
