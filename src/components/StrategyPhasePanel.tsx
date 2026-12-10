import { Player } from '../types';
import { allStrategyCardsAssigned } from '../gameLogic';
import { useAudio } from '../hooks/useAudio';
import { StrategyCardReference } from './reference/StrategyCardReference';
import { holdersByCard } from '../lib/strategyHolders';

interface StrategyPhasePanelProps {
  players: Player[];
  onUpdateStrategyCard: (playerId: string, card: string) => void;
  onBeginActionPhase: () => void;
  thundersEdge: boolean;
  onToggleThundersEdge: (next: boolean) => void;
}

const STRATEGY_CARDS = [
  { value: '1', label: '1 - Leadership' },
  { value: '2', label: '2 - Diplomacy' },
  { value: '3', label: '3 - Politics' },
  { value: '4', label: '4 - Construction' },
  { value: '5', label: '5 - Trade' },
  { value: '6', label: '6 - Warfare' },
  { value: '7', label: '7 - Technology' },
  { value: '8', label: '8 - Imperial' },
];

export function StrategyPhasePanel({
  players,
  onUpdateStrategyCard,
  onBeginActionPhase,
  thundersEdge,
  onToggleThundersEdge,
}: StrategyPhasePanelProps) {
  const canBeginAction = allStrategyCardsAssigned(players);
  const audio = useAudio();

  // Get cards that are already assigned
  const assignedCards = players
    .map(p => p.strategyCard?.split(' ')[0]) // Extract "1" from "1 - Leadership"
    .filter(Boolean);
  
  // Get available cards for a player
  const getAvailableCards = (currentPlayerCard?: string) => {
    const currentCardNumber = currentPlayerCard?.split(' ')[0];
    return STRATEGY_CARDS.filter(
      card => card.value === currentCardNumber || !assignedCards.includes(card.value)
    );
  };

  return (
    <div style={{
      backgroundColor: '#0f172a',
      border: '2px solid #fbbf24',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '24px',
    }}>
      <h2 style={{
        fontSize: '24px',
        fontWeight: 'bold',
        color: '#fbbf24',
        marginBottom: '16px',
        textAlign: 'center',
      }}>
        ⚡ Strategy Phase
      </h2>
      
      <p style={{
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: '24px',
      }}>
        Assign strategy cards to each player
      </p>

      <div style={{
        display: 'grid',
        gap: '12px',
        marginBottom: '24px',
      }}>
        {players.map(player => (
          <div
            key={player.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              backgroundColor: '#1e293b',
              padding: '12px 16px',
              borderRadius: '8px',
              border: `2px solid ${player.color}`,
            }}
          >
            <div style={{
              flex: 1,
              fontWeight: '600',
              color: player.color,
            }}>
              {player.name}
            </div>
            <select
              value={player.strategyCard || ''}
              onChange={(e) => {
                onUpdateStrategyCard(player.id, e.target.value);
                audio.play('strategy-card', { volume: 0.6 });
              }}
              style={{
                flex: 2,
                backgroundColor: '#0f172a',
                color: '#f1f5f9',
                border: '2px solid #334155',
                borderRadius: '6px',
                padding: '8px 12px',
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              <option value="">Select Strategy Card...</option>
              {getAvailableCards(player.strategyCard).map(card => (
                <option key={card.value} value={card.label}>
                  {card.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <button
        onClick={onBeginActionPhase}
        disabled={!canBeginAction}
        style={{
          width: '100%',
          backgroundColor: canBeginAction ? '#fbbf24' : '#334155',
          color: canBeginAction ? '#050814' : '#64748b',
          border: `2px solid ${canBeginAction ? '#fbbf24' : '#334155'}`,
          borderRadius: '8px',
          padding: '16px',
          fontSize: '18px',
          fontWeight: 'bold',
          cursor: canBeginAction ? 'pointer' : 'not-allowed',
          boxShadow: canBeginAction ? '0 0 20px rgba(251, 191, 36, 0.3)' : 'none',
        }}
      >
        Begin Action Phase →
      </button>

      {!canBeginAction && (
        <p style={{
          textAlign: 'center',
          color: '#64748b',
          fontSize: '12px',
          marginTop: '8px',
          fontStyle: 'italic',
        }}>
          All players must have strategy cards assigned
        </p>
      )}

      <details style={{ marginTop: '20px' }}>
        <summary style={{ cursor: 'pointer', color: '#fbbf24', fontWeight: 600 }}>Strategy card text</summary>
        <div style={{ marginTop: '12px' }}>
          <StrategyCardReference
            holders={holdersByCard(players)}
            thundersEdge={thundersEdge}
            onToggleThundersEdge={onToggleThundersEdge}
          />
        </div>
      </details>
    </div>
  );
}
