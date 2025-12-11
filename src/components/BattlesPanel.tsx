import { useState } from 'react';
import { Battle, Player } from '../types';
import { BattleForm } from './BattleForm';
import { BattleDetailView } from './BattleDetailView';
import { BattleSimulator } from './BattleSimulator';
import { MultiplayerBattleSimulator } from './MultiplayerBattleSimulator';
import { GroundCombatSimulator } from './GroundCombatSimulator';

interface BattlesPanelProps {
  battles: Battle[];
  players: Player[];
  currentRound: number;
  currentPhase: 'Strategy' | 'Action' | 'Status' | 'Agenda';
  onAddBattle: (battle: Omit<Battle, 'id' | 'timestamp'>) => void;
  currentPlayerId?: string;
  isHost?: boolean;
  onSendAction?: (action: any) => void;
  roomId?: string;
}

export function BattlesPanel({
  battles,
  players,
  currentRound,
  currentPhase,
  onAddBattle,
  currentPlayerId,
  isHost = false,
  onSendAction,
  roomId,
}: BattlesPanelProps) {
  const [showBattleForm, setShowBattleForm] = useState(false);
  const [filterPlayerId, setFilterPlayerId] = useState<string>('');
  const [selectedBattle, setSelectedBattle] = useState<Battle | null>(null);
  const [activeView, setActiveView] = useState<'log' | 'simulator' | 'multiplayer' | 'ground'>('log');

  const getPlayerName = (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    return player ? `${player.name}` : 'Unknown';
  };

  const getPlayerColor = (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    return player?.color || '#666';
  };

  // Calculate battle statistics
  const battleStats = players.map((player) => {
    const participatedBattles = battles.filter(
      (b) => b.attackerPlayerId === player.id || b.defenderPlayerId === player.id
    );
    const wins = battles.filter((b) => b.winnerPlayerId === player.id).length;
    const losses = battles.filter((b) => b.loserPlayerId === player.id).length;
    const winRate = participatedBattles.length > 0 
      ? ((wins / participatedBattles.length) * 100).toFixed(1) 
      : '0.0';

    return {
      player,
      battles: participatedBattles.length,
      wins,
      losses,
      winRate,
    };
  });

  // Filter battles
  const filteredBattles = filterPlayerId
    ? battles.filter(
        (b) =>
          b.attackerPlayerId === filterPlayerId ||
          b.defenderPlayerId === filterPlayerId
      )
    : battles;

  // If a battle is selected, show detail view
  if (selectedBattle) {
    return (
      <BattleDetailView
        battle={selectedBattle}
        players={players}
        onBack={() => setSelectedBattle(null)}
      />
    );
  }

  return (
    <div>
      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', borderBottom: '2px solid rgba(251, 191, 36, 0.2)' }}>
        <button
          onClick={() => setActiveView('log')}
          style={{
            backgroundColor: activeView === 'log' ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
            color: activeView === 'log' ? '#fbbf24' : '#94a3b8',
            border: 'none',
            borderBottom: activeView === 'log' ? '2px solid #fbbf24' : '2px solid transparent',
            padding: '12px 24px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            transition: 'all 0.2s',
            marginBottom: '-2px',
          }}
        >
          📊 Battle Log
        </button>
        <button
          onClick={() => setActiveView('simulator')}
          style={{
            backgroundColor: activeView === 'simulator' ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
            color: activeView === 'simulator' ? '#fbbf24' : '#94a3b8',
            border: 'none',
            borderBottom: activeView === 'simulator' ? '2px solid #fbbf24' : '2px solid transparent',
            padding: '12px 24px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            transition: 'all 0.2s',
            marginBottom: '-2px',
          }}
        >
          ⚔️ Solo Simulator
        </button>
        <button
          onClick={() => setActiveView('multiplayer')}
          style={{
            backgroundColor: activeView === 'multiplayer' ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
            color: activeView === 'multiplayer' ? '#fbbf24' : '#94a3b8',
            border: 'none',
            borderBottom: activeView === 'multiplayer' ? '2px solid #fbbf24' : '2px solid transparent',
            padding: '12px 24px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            transition: 'all 0.2s',
            marginBottom: '-2px',
          }}
        >
          🎮 Multiplayer Battle
        </button>
        <button
          onClick={() => setActiveView('ground')}
          style={{
            backgroundColor: activeView === 'ground' ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
            color: activeView === 'ground' ? '#fbbf24' : '#94a3b8',
            border: 'none',
            borderBottom: activeView === 'ground' ? '2px solid #fbbf24' : '2px solid transparent',
            padding: '12px 24px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            transition: 'all 0.2s',
            marginBottom: '-2px',
          }}
        >
          🪖 Ground Combat
        </button>
      </div>

      {/* Show Battle Simulator */}
      {activeView === 'simulator' && <BattleSimulator />}

      {/* Show Multiplayer Battle */}
      {activeView === 'multiplayer' && (
        <MultiplayerBattleSimulator
          players={players}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          roomId={roomId}
        />
      )}

      {/* Show Ground Combat */}
      {activeView === 'ground' && (
        <GroundCombatSimulator
          players={players}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          onSendAction={onSendAction}
        />
      )}

      {/* Show Battle Log */}
      {activeView === 'log' && (
        <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h2 style={{ margin: 0, color: '#fbbf24', fontSize: '24px', textShadow: '0 0 10px rgba(251, 191, 36, 0.3)' }}>
            ⚔️ Battle Log
          </h2>
          <span
            title="Combat Steps: 1) Anti-Fighter Barrage 2) Announce Retreats 3) Roll Dice 4) Assign Hits 5) Retreat. Press F1 for full combat rules."
            style={{
              display: 'inline-block',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: '#374151',
              color: '#06b6d4',
              fontSize: '14px',
              fontWeight: 'bold',
              textAlign: 'center',
              lineHeight: '20px',
              cursor: 'help',
              border: '1px solid #06b6d4',
            }}
          >
            ?
          </span>
        </div>
        <button
          onClick={() => setShowBattleForm(true)}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#dc2626',
            color: 'white',
            border: '2px solid #991b1b',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: 'bold',
            boxShadow: '0 0 15px rgba(220, 38, 38, 0.4)',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#b91c1c';
            e.currentTarget.style.boxShadow = '0 0 20px rgba(220, 38, 38, 0.6)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#dc2626';
            e.currentTarget.style.boxShadow = '0 0 15px rgba(220, 38, 38, 0.4)';
          }}
        >
          ⚔️ Log Battle
        </button>
      </div>

      {/* Battle Statistics */}
      <div
        style={{
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
          marginBottom: '20px',
          boxShadow: '0 0 20px rgba(0, 0, 0, 0.5)',
        }}
      >
        <h3 style={{ marginTop: 0, color: '#fbbf24', fontSize: '18px' }}>📊 Battle Statistics</h3>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          {battleStats.map(({ player, battles, wins, losses, winRate }) => (
            <div
              key={player.id}
              style={{
                padding: '15px',
                backgroundColor: '#111827',
                border: '1px solid #374151',
                borderRadius: '5px',
                borderLeft: `4px solid ${player.color}`,
                minWidth: '200px',
                boxShadow: `0 0 15px ${player.color}30`,
              }}
            >
              <strong style={{ fontSize: '16px', color: '#e5e7eb' }}>{player.name}</strong>
              <div style={{ marginTop: '8px', fontSize: '14px', color: '#9ca3af' }}>
                <div>Battles: {battles}</div>
                <div style={{ color: '#10b981' }}>Wins: {wins}</div>
                <div style={{ color: '#dc2626' }}>Losses: {losses}</div>
                <div style={{ color: '#fbbf24' }}>Win Rate: {winRate}%</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter */}
      <div style={{ marginBottom: '15px' }}>
        <label style={{ marginRight: '10px', color: '#9ca3af', fontSize: '14px' }}>Filter by Player:</label>
        <select
          value={filterPlayerId}
          onChange={(e) => setFilterPlayerId(e.target.value)}
          style={{
            padding: '8px 12px',
            fontSize: '14px',
            backgroundColor: '#111827',
            color: '#e5e7eb',
            border: '1px solid #374151',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          <option value="">All Players</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Battles Table */}
      {filteredBattles.length === 0 ? (
        <div
          style={{
            backgroundColor: '#0b1020',
            border: '2px dashed #374151',
            borderRadius: '8px',
            padding: '40px',
            textAlign: 'center',
          }}
        >
          <p style={{ color: '#9ca3af', fontSize: '16px', margin: 0 }}>
            ⚔️ No battles logged yet. Click "Log Battle" to record the first combat!
          </p>
        </div>
      ) : (
        <div
          style={{
            overflowX: 'auto',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
            padding: '10px',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#111827', color: '#fbbf24' }}>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Round</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Phase</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Location</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Attacker</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Defender</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Winner</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Notes</th>
                <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...filteredBattles].reverse().map((battle, index) => (
                <tr
                  key={battle.id}
                  style={{
                    backgroundColor: index % 2 === 0 ? '#111827' : '#0b1020',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#1f2937';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = index % 2 === 0 ? '#111827' : '#0b1020';
                  }}
                >
                  <td style={{ padding: '12px', borderBottom: '1px solid #374151', color: '#e5e7eb' }}>
                    {battle.roundNumber}
                  </td>
                  <td style={{ padding: '12px', borderBottom: '1px solid #374151', color: '#9ca3af' }}>
                    {battle.phase}
                  </td>
                  <td style={{ padding: '12px', borderBottom: '1px solid #374151', color: '#06b6d4' }}>
                    {battle.location}
                  </td>
                  <td
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #374151',
                      color: getPlayerColor(battle.attackerPlayerId),
                      fontWeight: 'bold',
                      textShadow: `0 0 10px ${getPlayerColor(battle.attackerPlayerId)}50`,
                    }}
                  >
                    {getPlayerName(battle.attackerPlayerId)}
                  </td>
                  <td
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #374151',
                      color: getPlayerColor(battle.defenderPlayerId),
                      fontWeight: 'bold',
                      textShadow: `0 0 10px ${getPlayerColor(battle.defenderPlayerId)}50`,
                    }}
                  >
                    {getPlayerName(battle.defenderPlayerId)}
                  </td>
                  <td
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #374151',
                      color: getPlayerColor(battle.winnerPlayerId),
                      fontWeight: 'bold',
                      textShadow: `0 0 10px ${getPlayerColor(battle.winnerPlayerId)}80`,
                    }}
                  >
                    {getPlayerName(battle.winnerPlayerId)} ⭐
                  </td>
                  <td
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #374151',
                      fontSize: '12px',
                      color: '#9ca3af',
                    }}
                  >
                    {battle.notes ? (battle.notes.length > 30 ? battle.notes.substring(0, 30) + '...' : battle.notes) : '-'}
                  </td>
                  <td
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #374151',
                      textAlign: 'center',
                    }}
                  >
                    <button
                      onClick={() => setSelectedBattle(battle)}
                      style={{
                        padding: '6px 12px',
                        fontSize: '13px',
                        backgroundColor: '#2563eb',
                        color: 'white',
                        border: '1px solid #1d4ed8',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        fontWeight: 'bold',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#1d4ed8';
                        e.currentTarget.style.boxShadow = '0 0 10px rgba(37, 99, 235, 0.5)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#2563eb';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Battle Form Modal */}
      {showBattleForm && (
        <BattleForm
          players={players}
          currentRound={currentRound}
          currentPhase={currentPhase}
          onClose={() => setShowBattleForm(false)}
          onAddBattle={onAddBattle}
        />
      )}
        </>
      )}
    </div>
  );
}
