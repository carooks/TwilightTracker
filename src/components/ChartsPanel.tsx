import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { GameState, Phase } from '../types';
import { formatTime } from '../hooks/useGameTimer';

interface ChartsPanelProps {
  gameState: GameState;
}

export function ChartsPanel({ gameState }: ChartsPanelProps) {
  // Prepare VP progression data
  const vpProgressionData = gameState.vpHistory.map((entry) => {
    const dataPoint: any = { round: entry.roundNumber };
    gameState.players.forEach((player) => {
      dataPoint[player.name] = entry.playerVPs[player.id] || 0;
    });
    return dataPoint;
  });

  // Prepare time per player data
  const timePerPlayerData = gameState.players.map((player) => ({
    name: player.name,
    time: player.totalTimeMs / 1000 / 60, // Convert to minutes
    color: player.color,
  }));

  // Prepare time by phase data (global)
  const PHASES: Phase[] = ['Strategy', 'Action', 'Status', 'Agenda'];
  const timeByPhaseData = PHASES.map((phase) => ({
    phase,
    minutes: gameState.timeByPhase[phase] / 1000 / 60,
  }));

  // Prepare time by phase per player
  const timeByPhasePerPlayerData = gameState.players.map((player) => {
    const data: any = { player: player.name };
    PHASES.forEach((phase) => {
      data[phase] = player.timeByPhase[phase] / 1000 / 60; // minutes
    });
    return data;
  });

  const hasData = gameState.vpHistory.length > 1 || gameState.turns.length > 0;

  if (!hasData) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: '#666' }}>
        <h2>No data to visualize yet</h2>
        <p>Start playing and tracking turns to see charts and analytics!</p>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ color: '#e5e7eb' }}>Game Analytics</h2>

      {/* VP Progression Chart */}
      {vpProgressionData.length > 1 && (
        <div
          style={{
            marginBottom: '40px',
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
          }}
        >
          <h3 style={{ marginTop: 0, color: '#fbbf24' }}>Victory Points Progression</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={vpProgressionData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="round" label={{ value: 'Round', position: 'insideBottom', offset: -5 }} />
              <YAxis label={{ value: 'VP', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              {gameState.players.map((player) => (
                <Line
                  key={player.id}
                  type="monotone"
                  dataKey={player.name}
                  stroke={player.color}
                  strokeWidth={3}
                  dot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Time Per Player Chart */}
      {timePerPlayerData.some(d => d.time > 0) && (
        <div
          style={{
            marginBottom: '40px',
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
          }}
        >
          <h3 style={{ marginTop: 0, color: '#06b6d4' }}>Total Time Spent Per Player</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={timePerPlayerData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis label={{ value: 'Minutes', angle: -90, position: 'insideLeft' }} />
              <Tooltip
                formatter={(value: any) => typeof value === 'number' ? `${value.toFixed(1)} min` : value}
              />
              <Bar dataKey="time" fill="#2196F3">
                {timePerPlayerData.map((entry, index) => (
                  <Bar key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Time By Phase (Global) */}
      {timeByPhaseData.some(d => d.minutes > 0) && (
        <div
          style={{
            marginBottom: '40px',
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
          }}
        >
          <h3 style={{ marginTop: 0, color: '#8b5cf6' }}>Total Time by Phase</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={timeByPhaseData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="phase" />
              <YAxis label={{ value: 'Minutes', angle: -90, position: 'insideLeft' }} />
              <Tooltip
                formatter={(value: any) => typeof value === 'number' ? `${value.toFixed(1)} min` : value}
              />
              <Bar dataKey="minutes" fill="#8b5cf6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Time By Phase Per Player (Stacked) */}
      {timeByPhasePerPlayerData.some(d => PHASES.some(p => d[p] > 0)) && (
        <div
          style={{
            marginBottom: '40px',
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
          }}
        >
          <h3 style={{ marginTop: 0, color: '#14b8a6' }}>Time by Phase (Per Player)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={timeByPhasePerPlayerData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="player" />
              <YAxis label={{ value: 'Minutes', angle: -90, position: 'insideLeft' }} />
              <Tooltip
                formatter={(value: any) => typeof value === 'number' ? `${value.toFixed(1)} min` : value}
              />
              <Legend />
              <Bar dataKey="Strategy" stackId="a" fill="#8b5cf6" />
              <Bar dataKey="Action" stackId="a" fill="#14b8a6" />
              <Bar dataKey="Status" stackId="a" fill="#fbbf24" />
              <Bar dataKey="Agenda" stackId="a" fill="#d946ef" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Phase Metrics Summary */}
      <div
        style={{
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <h3 style={{ marginTop: 0, color: '#d946ef' }}>Phase Time Summary</h3>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          {PHASES.map((phase) => {
            const timeMs = gameState.timeByPhase[phase];
            const phaseColor = {
              Strategy: '#8b5cf6',
              Action: '#14b8a6',
              Status: '#fbbf24',
              Agenda: '#d946ef',
            }[phase];

            return (
              <div
                key={phase}
                style={{
                  padding: '15px 25px',
                  backgroundColor: '#111827',
                  borderRadius: '5px',
                  border: `2px solid ${phaseColor}`,
                  minWidth: '150px',
                  boxShadow: `0 0 10px ${phaseColor}30`,
                }}
              >
                <strong style={{ fontSize: '16px', color: phaseColor }}>
                  {phase}
                </strong>
                <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '8px', color: '#e5e7eb' }}>
                  {formatTime(timeMs)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
