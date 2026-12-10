import { useState } from 'react';
import type { GameState, Player } from '../../types';
import { FactionCardModal } from '../factions/FactionCard';
import { PlayerRow } from '../PlayerRow';

export interface PlayersTableProps {
  gameState: GameState;
  orderedPlayers: Player[];
  currentPlayer: Player;
  setSelectedPlayerId: (playerId: string | null) => void;
  handleSetCurrentPlayer: (playerIndex: number) => void;
  handleAdjustVP: (playerId: string, amount: number) => void;
  vpTarget: number;
  onChangeVpTarget: (target: number) => void;
}

export function PlayersTable({
  gameState,
  orderedPlayers,
  currentPlayer,
  setSelectedPlayerId,
  handleSetCurrentPlayer,
  handleAdjustVP,
  vpTarget,
  onChangeVpTarget,
}: PlayersTableProps) {
  const [factionCard, setFactionCard] = useState<Player | null>(null);
  return (
    <>
      <div className="ns-panel" style={{ overflowX: 'auto', padding: 0, marginTop: '20px' }}>
        <table className="ns-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Player</th>
              <th style={{ textAlign: 'left' }}>Faction</th>
              <th style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                VP of{' '}
                <select
                  aria-label="Points to win"
                  value={vpTarget}
                  onChange={(e) => onChangeVpTarget(Number(e.target.value))}
                  style={{ background: 'transparent', color: 'inherit', border: '1px solid #334155', borderRadius: 4, font: 'inherit', padding: '0 2px' }}
                >
                  {[...new Set([10, 12, 14, vpTarget])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n} style={{ background: '#0f172a' }}>
                      {n}
                    </option>
                  ))}
                </select>
              </th>
              <th style={{ textAlign: 'center' }}>Public Obj</th>
              <th style={{ textAlign: 'center' }}>Secret Obj</th>
              <th style={{ textAlign: 'center' }}>Turns</th>
              <th style={{ textAlign: 'center' }}>Total Time</th>
              <th style={{ textAlign: 'center' }}>Avg Turn</th>
              <th style={{ textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orderedPlayers.map((player) => {
              const originalIndex = gameState.players.findIndex(p => p.id === player.id);
              const isCurrentPlayer = player.id === currentPlayer.id;
              return (
                <PlayerRow
                  key={player.id}
                  player={player}
                  isCurrentPlayer={isCurrentPlayer}
                  onOpenObjectives={() => setSelectedPlayerId(player.id)}
                  onSetCurrentPlayer={() => handleSetCurrentPlayer(originalIndex)}
                  onAdjustVP={(amount) => handleAdjustVP(player.id, amount)}
                  onShowFaction={() => setFactionCard(player)}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      {factionCard && (
        <FactionCardModal
          factionName={factionCard.faction}
          playerName={factionCard.name}
          onClose={() => setFactionCard(null)}
        />
      )}
    </>
  );
}
