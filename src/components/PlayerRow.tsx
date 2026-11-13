import { Player } from '../types';
import { formatTime } from '../hooks/useGameTimer';

interface PlayerRowProps {
  player: Player;
  isCurrentPlayer: boolean;
  onOpenObjectives: () => void;
  onSetCurrentPlayer: () => void;
  onAdjustVP: (amount: number) => void;
  onShowFaction?: () => void;
}

export function PlayerRow({
  player,
  isCurrentPlayer,
  onOpenObjectives,
  onSetCurrentPlayer,
  onAdjustVP,
  onShowFaction,
}: PlayerRowProps) {
  const averageTurnTime = player.totalTurns > 0
    ? player.totalTimeMs / player.totalTurns
    : 0;

  return (
    <tr
      className={isCurrentPlayer ? 'ns-table-row--current' : ''}
      style={{
        fontWeight: isCurrentPlayer ? '600' : 'normal',
      }}
    >
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', color: '#e5e7eb' }}>
        {player.name}
        {isCurrentPlayer && (
          <span style={{ marginLeft: '8px' }}>
            {/* TODO: Replace with active player icon */}
            {/* <img src="/assets/icon-player-active.svg" style={{width: '16px', verticalAlign: 'middle'}} /> */}
            👉
          </span>
        )}
        {player.hasPassed && (
          <span style={{
            marginLeft: '8px',
            padding: '2px 8px',
            backgroundColor: '#f59e0b',
            color: '#1f2937',
            borderRadius: '4px',
            fontSize: '12px',
            fontWeight: 'bold',
          }}>
            PASSED
          </span>
        )}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', color: '#9ca3af' }}>
        {onShowFaction && player.faction ? (
          <button
            type="button"
            onClick={onShowFaction}
            title="Show faction card"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'inherit',
              font: 'inherit',
              textAlign: 'left',
              cursor: 'pointer',
              textDecoration: 'underline dotted',
              textUnderlineOffset: '3px',
            }}
          >
            {player.faction}
          </button>
        ) : (
          player.faction
        )}
      </td>
      <td
        style={{
          padding: '12px',
          borderBottom: '1px solid #374151',
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <button
            onClick={() => onAdjustVP(-1)}
            disabled={player.victoryPoints <= 0}
            style={{
              width: '24px',
              height: '24px',
              padding: '0',
              cursor: player.victoryPoints <= 0 ? 'not-allowed' : 'pointer',
              backgroundColor: player.victoryPoints <= 0 ? '#374151' : '#dc2626',
              color: 'white',
              border: 'none',
              borderRadius: '3px',
              fontSize: '16px',
              fontWeight: 'bold',
              transition: 'all 0.2s',
              opacity: player.victoryPoints <= 0 ? 0.5 : 1,
            }}
            onMouseEnter={(e) => {
              if (player.victoryPoints > 0) {
                e.currentTarget.style.backgroundColor = '#b91c1c';
              }
            }}
            onMouseLeave={(e) => {
              if (player.victoryPoints > 0) {
                e.currentTarget.style.backgroundColor = '#dc2626';
              }
            }}
            title="Decrease VP"
          >
            −
          </button>
          <span
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: '#fbbf24',
              minWidth: '30px',
            }}
          >
            {player.victoryPoints}
          </span>
          <button
            onClick={() => onAdjustVP(1)}
            style={{
              width: '24px',
              height: '24px',
              padding: '0',
              cursor: 'pointer',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '3px',
              fontSize: '16px',
              fontWeight: 'bold',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#059669';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#10b981';
            }}
            title="Increase VP"
          >
            +
          </button>
        </div>
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center', color: '#9ca3af' }}>
        {player.publicObjectivesScored}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center', color: '#9ca3af' }}>
        {player.secretObjectivesScored}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center', color: '#9ca3af' }}>
        {player.totalTurns}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center', color: '#9ca3af' }}>
        {formatTime(player.totalTimeMs)}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center', color: '#9ca3af' }}>
        {formatTime(averageTurnTime)}
      </td>
      <td style={{ padding: '12px', borderBottom: '1px solid #374151', textAlign: 'center' }}>
        <button
          onClick={onOpenObjectives}
          style={{
            padding: '6px 12px',
            marginRight: '5px',
            cursor: 'pointer',
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '3px',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#1d4ed8';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2563eb';
          }}
        >
          Objectives
        </button>
        {!isCurrentPlayer && (
          <button
            onClick={onSetCurrentPlayer}
            style={{
              padding: '6px 12px',
              cursor: 'pointer',
              backgroundColor: '#fbbf24',
              color: '#050814',
              border: 'none',
              borderRadius: '3px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f59e0b';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fbbf24';
            }}
          >
            Set Active
          </button>
        )}
      </td>
    </tr>
  );
}
