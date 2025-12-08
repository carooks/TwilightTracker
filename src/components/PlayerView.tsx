import { useState, useEffect } from 'react';
import { useSupabaseMultiplayer } from '../hooks/useSupabaseMultiplayer';

const FACTIONS = [
  { name: 'The Arborec', color: '#22c55e' },
  { name: 'The Barony of Letnev', color: '#dc2626' },
  { name: 'The Clan of Saar', color: '#f59e0b' },
  { name: 'The Embers of Muaat', color: '#f97316' },
  { name: 'The Emirates of Hacan', color: '#fbbf24' },
  { name: 'The Federation of Sol', color: '#3b82f6' },
  { name: 'The Ghosts of Creuss', color: '#8b5cf6' },
  { name: 'The L1Z1X Mindnet', color: '#64748b' },
  { name: 'The Mentak Coalition', color: '#f43f5e' },
  { name: 'The Naalu Collective', color: '#84cc16' },
  { name: 'The Nekro Virus', color: '#7c3aed' },
  { name: 'Sardakk N\'orr', color: '#ef4444' },
  { name: 'The Universities of Jol-Nar', color: '#06b6d4' },
  { name: 'The Winnu', color: '#eab308' },
  { name: 'The Xxcha Kingdom', color: '#10b981' },
  { name: 'The Yin Brotherhood', color: '#6366f1' },
  { name: 'The Yssaril Tribes', color: '#14b8a6' },
  { name: 'The Argent Flight', color: '#cbd5e1' },
  { name: 'The Empyrean', color: '#a78bfa' },
  { name: 'The Mahact Gene-Sorcerers', color: '#be123c' },
  { name: 'The Naaz-Rokha Alliance', color: '#65a30d' },
  { name: 'The Nomad', color: '#78716c' },
  { name: 'The Titans of Ul', color: '#0ea5e9' },
  { name: 'The Vuil\'raith Cabal', color: '#991b1b' },
];

interface PlayerViewProps {
  roomCode: string;
  playerId: string;
  playerName: string;
  onLeave: () => void;
}

export function PlayerView({ roomCode, playerId, playerName, onLeave }: PlayerViewProps) {
  const { room, selectFaction, sendAction, isConnected, toggleReady } = useSupabaseMultiplayer();
  const [selectedFaction, setSelectedFaction] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [showNotification, setShowNotification] = useState(false);
  const [gameState, setGameState] = useState<any>(null);

  const currentPlayer = room?.players.find(p => p.id === playerId);
  const isMyTurn = gameState?.activePlayerId === playerId;

  // Listen for game state updates
  useEffect(() => {
    const handleGameStateUpdate = (event: any) => {
      setGameState(event.detail);
    };

    window.addEventListener('gameStateUpdate', handleGameStateUpdate);
    return () => window.removeEventListener('gameStateUpdate', handleGameStateUpdate);
  }, []);

  useEffect(() => {
    if (isMyTurn && !showNotification) {
      setShowNotification(true);
      
      // Request notification permission if not granted
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
      
      // Show browser notification
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Your Turn!', {
          body: `It's your turn in Twilight Imperium`,
          icon: '/vite.svg',
        });
      }
      
      // Vibrate if supported
      if ('vibrate' in navigator) {
        navigator.vibrate([200, 100, 200]);
      }
      
      setTimeout(() => setShowNotification(false), 5000);
    }
  }, [isMyTurn, showNotification]);

  const handleSelectFaction = async (faction: string, color: string) => {
    setSelectedFaction(faction);
    setSelectedColor(color);
    await selectFaction(faction, color);
    await toggleReady();
  };

  const handleEndTurn = () => {
    sendAction('END_TURN');
  };

  // Not selected faction yet
  if (!currentPlayer?.isReady) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#050814',
        padding: '16px',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
          padding: '16px',
          backgroundColor: '#0b1020',
          borderRadius: '12px',
          border: '2px solid #14b8a6',
        }}>
          <div>
            <h1 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: '#14b8a6',
              marginBottom: '4px',
            }}>
              Select Your Faction
            </h1>
            <p style={{ color: '#64748b', fontSize: '12px' }}>
              Room: {roomCode} • {playerName}
            </p>
          </div>
          <button
            onClick={onLeave}
            style={{
              backgroundColor: '#1e293b',
              color: '#94a3b8',
              border: '2px solid #334155',
              borderRadius: '8px',
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Leave
          </button>
        </div>

        {/* Faction Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: '12px',
        }}>
          {FACTIONS.map((faction) => {
            const isSelected = selectedFaction === faction.name;
            const isTaken = room?.players.some(p => p.faction === faction.name && p.id !== playerId);
            
            return (
              <button
                key={faction.name}
                onClick={() => !isTaken && handleSelectFaction(faction.name, faction.color)}
                disabled={isTaken}
                style={{
                  backgroundColor: isSelected ? '#111827' : '#0b1020',
                  border: `3px solid ${isSelected ? faction.color : isTaken ? '#334155' : '#334155'}`,
                  borderRadius: '12px',
                  padding: '16px 12px',
                  cursor: isTaken ? 'not-allowed' : 'pointer',
                  opacity: isTaken ? 0.4 : 1,
                  transition: 'all 0.2s',
                  textAlign: 'center',
                }}
              >
                <div style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: faction.color,
                  margin: '0 auto 8px',
                  border: '2px solid #fff',
                }} />
                <div style={{
                  color: isSelected ? faction.color : '#f1f5f9',
                  fontSize: '13px',
                  fontWeight: isSelected ? '600' : '400',
                  lineHeight: '1.3',
                }}>
                  {faction.name}
                </div>
                {isTaken && (
                  <div style={{
                    color: '#64748b',
                    fontSize: '10px',
                    marginTop: '4px',
                  }}>
                    Taken
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {selectedFaction && (
          <div style={{
            position: 'fixed',
            bottom: '16px',
            left: '16px',
            right: '16px',
            backgroundColor: '#0b1020',
            border: `3px solid ${selectedColor}`,
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
            boxShadow: `0 0 30px ${selectedColor}60`,
          }}>
            <p style={{
              color: selectedColor || '#fbbf24',
              fontSize: '16px',
              fontWeight: 'bold',
              marginBottom: '4px',
            }}>
              ✓ {selectedFaction} Selected
            </p>
            <p style={{
              color: '#64748b',
              fontSize: '12px',
            }}>
              Waiting for host to start the game...
            </p>
          </div>
        )}
      </div>
    );
  }

  // Game in progress
  const playerGameState = gameState?.players?.find((p: any) => p.id === playerId);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#050814',
      padding: '16px',
    }}>
      {/* Turn Notification */}
      {showNotification && isMyTurn && (
        <div style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: '#fbbf24',
          color: '#050814',
          padding: '16px 32px',
          borderRadius: '12px',
          fontSize: '18px',
          fontWeight: 'bold',
          zIndex: 10000,
          boxShadow: '0 8px 24px rgba(251, 191, 36, 0.5)',
          animation: 'pulse 1s infinite',
        }}>
          🔔 It's Your Turn!
        </div>
      )}

      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '24px',
        padding: '16px',
        backgroundColor: '#0b1020',
        borderRadius: '12px',
        border: `2px solid ${currentPlayer?.color || '#334155'}`,
      }}>
        <div>
          <h1 style={{
            fontSize: '18px',
            fontWeight: 'bold',
            color: (currentPlayer?.color as string) || '#fbbf24',
            marginBottom: '4px',
          }}>
            {currentPlayer?.faction}
          </h1>
          <p style={{ color: '#64748b', fontSize: '12px' }}>
            {playerName} • Room: {roomCode}
          </p>
        </div>
        <button
          onClick={onLeave}
          style={{
            backgroundColor: '#1e293b',
            color: '#94a3b8',
            border: '2px solid #334155',
            borderRadius: '8px',
            padding: '8px 16px',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          Leave
        </button>
      </div>

      {/* Player Stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '12px',
        marginBottom: '24px',
      }}>
        <div style={{
          backgroundColor: '#0b1020',
          border: '2px solid #fbbf24',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center',
        }}>
          <div style={{
            fontSize: '32px',
            fontWeight: 'bold',
            color: '#fbbf24',
            marginBottom: '4px',
          }}>
            {playerGameState?.vp || 0}
          </div>
          <div style={{ color: '#94a3b8', fontSize: '12px' }}>
            Victory Points
          </div>
        </div>

        <div style={{
          backgroundColor: '#0b1020',
          border: '2px solid #14b8a6',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center',
        }}>
          <div style={{
            fontSize: '32px',
            fontWeight: 'bold',
            color: '#14b8a6',
            marginBottom: '4px',
          }}>
            {gameState?.currentRound || 1}
          </div>
          <div style={{ color: '#94a3b8', fontSize: '12px' }}>
            Round
          </div>
        </div>
      </div>

      {/* Turn Status */}
      <div style={{
        backgroundColor: isMyTurn ? '#fbbf2420' : '#0b1020',
        border: `2px solid ${isMyTurn ? '#fbbf24' : '#334155'}`,
        borderRadius: '12px',
        padding: '20px',
        textAlign: 'center',
        marginBottom: '24px',
      }}>
        {isMyTurn ? (
          <>
            <div style={{
              fontSize: '24px',
              fontWeight: 'bold',
              color: '#fbbf24',
              marginBottom: '8px',
            }}>
              🎯 Your Turn
            </div>
            <button
              onClick={handleEndTurn}
              style={{
                backgroundColor: '#fbbf24',
                color: '#050814',
                border: '2px solid #fbbf24',
                borderRadius: '8px',
                padding: '12px 32px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
                marginTop: '12px',
                boxShadow: '0 4px 12px rgba(251, 191, 36, 0.3)',
              }}
            >
              End Turn
            </button>
          </>
        ) : (
          <>
            <div style={{
              fontSize: '18px',
              color: '#94a3b8',
              marginBottom: '4px',
            }}>
              ⏳ Waiting for your turn...
            </div>
            <div style={{
              color: '#64748b',
              fontSize: '12px',
            }}>
              Current: {gameState?.activePlayerName || 'Starting...'}
            </div>
          </>
        )}
      </div>

      {/* Connection Status */}
      {!isConnected && (
        <div style={{
          backgroundColor: '#dc262620',
          border: '2px solid #dc2626',
          borderRadius: '8px',
          padding: '12px',
          textAlign: 'center',
          color: '#fca5a5',
          fontSize: '14px',
        }}>
          ⚠️ Connection lost. Reconnecting...
        </div>
      )}
    </div>
  );
}
