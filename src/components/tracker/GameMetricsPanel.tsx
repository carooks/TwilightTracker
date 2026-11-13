import type { GameState } from '../../types';
import { QuickStats } from '../QuickStats';
import { formatTime } from '../../hooks/useGameTimer';

export interface GameMetricsPanelProps {
  gameState: GameState;
  roomCode: string | undefined;
  totalGameTimeMs: number;
  totalTableTime: number;
  serverMetrics: any | null;
  serverMetricsError: string | null;
  serverMetricsLoading: boolean;
  diagnosticsToken: string;
  setDiagnosticsToken: (token: string) => void;
  fetchServerMetrics: () => void | Promise<void>;
}

export function GameMetricsPanel({
  gameState,
  roomCode,
  totalGameTimeMs,
  totalTableTime,
  serverMetrics,
  serverMetricsError,
  serverMetricsLoading,
  diagnosticsToken,
  setDiagnosticsToken,
  fetchServerMetrics,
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

          {/* Host-only Server Metrics */}
          {roomCode && (
            <div style={{
              backgroundColor: '#111827',
              border: '1px solid #374151',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '16px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ color: '#fbbf24', fontWeight: 700 }}>
                  Server Metrics
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    value={diagnosticsToken}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDiagnosticsToken(value);
                      try {
                        sessionStorage.setItem('diagnosticsToken', value);
                      } catch {
                        // ignore
                      }
                    }}
                    placeholder="Diagnostics token (prod only)"
                    style={{
                      padding: '6px 10px',
                      backgroundColor: '#0f1419',
                      border: '1px solid #374151',
                      borderRadius: '6px',
                      color: '#e5e7eb',
                      fontSize: '12px',
                      minWidth: '220px',
                    }}
                  />
                  <button
                    onClick={fetchServerMetrics}
                    disabled={serverMetricsLoading}
                    className="ns-button"
                    style={{ fontSize: '0.85rem' }}
                  >
                    {serverMetricsLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>
              </div>

              {serverMetricsError && (
                <div style={{ marginTop: '10px', color: '#fca5a5', fontSize: '12px' }}>
                  {serverMetricsError}
                </div>
              )}

              {serverMetrics && (
                <div style={{
                  marginTop: '10px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '10px',
                  color: '#cbd5e1',
                  fontSize: '12px',
                }}>
                  <div><strong>Uptime:</strong> {serverMetrics.uptimeSeconds ?? '—'}s</div>
                  <div><strong>Requests:</strong> {serverMetrics.requestsTotal ?? '—'}</div>
                  <div><strong>5xx:</strong> {serverMetrics.errors5xxTotal ?? '—'}</div>
                  <div><strong>p95:</strong> {serverMetrics.latencyMs?.p95 ?? '—'}ms</div>
                  <div><strong>Avg:</strong> {serverMetrics.latencyMs?.avg ? Math.round(serverMetrics.latencyMs.avg) : '—'}ms</div>
                  <div><strong>Commit:</strong> {serverMetrics.railway?.gitCommitSha ? String(serverMetrics.railway.gitCommitSha).slice(0, 7) : '—'}</div>
                </div>
              )}
            </div>
          )}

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
