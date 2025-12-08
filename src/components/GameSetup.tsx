import { useState } from 'react';
import { GameSetupForm } from '../types';

interface GameSetupProps {
  onStartGame: (setupData: GameSetupForm) => void;
}

const PRESET_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
  '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
];

export function GameSetup({ onStartGame }: GameSetupProps) {
  const [playerCount, setPlayerCount] = useState(4);
  const [players, setPlayers] = useState(
    Array.from({ length: 4 }, (_, i) => ({
      name: '',
      faction: '',
      color: PRESET_COLORS[i],
    }))
  );

  const handlePlayerCountChange = (count: number) => {
    setPlayerCount(count);
    const newPlayers = Array.from({ length: count }, (_, i) => ({
      name: players[i]?.name || '',
      faction: players[i]?.faction || '',
      color: players[i]?.color || PRESET_COLORS[i],
    }));
    setPlayers(newPlayers);
  };

  const handlePlayerChange = (
    index: number,
    field: 'name' | 'faction' | 'color',
    value: string
  ) => {
    const newPlayers = [...players];
    newPlayers[index] = { ...newPlayers[index], [field]: value };
    setPlayers(newPlayers);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    const allNamesValid = players.every(p => p.name.trim() !== '');
    const allFactionsValid = players.every(p => p.faction.trim() !== '');
    
    if (!allNamesValid || !allFactionsValid) {
      alert('Please fill in all player names and factions');
      return;
    }

    onStartGame({ playerCount, players });
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1 style={{ 
        textAlign: 'center', 
        marginBottom: '30px',
        color: '#fbbf24',
        fontSize: '2.5rem',
        fontWeight: '700',
        textShadow: '0 0 20px rgba(251, 191, 36, 0.3)'
      }}>
        {/* TODO: Add logo image */}
        {/* <img src="/assets/logo-main.svg" alt="TI" style={{height: '60px', verticalAlign: 'middle'}} /> */}
        Twilight Imperium Game Tracker
      </h1>
      
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '30px' }}>
          <label style={{ 
            display: 'block', 
            marginBottom: '10px', 
            fontWeight: 'bold',
            color: '#e5e7eb'
          }}>
            Number of Players:
          </label>
          <select
            value={playerCount}
            onChange={(e) => handlePlayerCountChange(Number(e.target.value))}
            style={{ 
              padding: '8px', 
              fontSize: '16px', 
              width: '100%',
              backgroundColor: '#111827',
              color: '#e5e7eb',
              border: '1px solid #374151',
              borderRadius: '5px'
            }}
          >
            {[2, 3, 4, 5, 6, 7, 8].map(num => (
              <option key={num} value={num}>{num} Players</option>
            ))}
          </select>
        </div>

        <div style={{ marginBottom: '30px' }}>
          <h2 style={{ marginBottom: '15px', color: '#e5e7eb' }}>Player Setup</h2>
          {players.map((player, index) => (
            <div
              key={index}
              style={{
                marginBottom: '20px',
                padding: '15px',
                border: '1px solid #374151',
                borderRadius: '5px',
                backgroundColor: '#0b1020',
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: '10px', color: '#06b6d4' }}>
                Player {index + 1}
              </h3>
              
              <div style={{ marginBottom: '10px' }}>
                <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                  Name:
                </label>
                <input
                  type="text"
                  value={player.name}
                  onChange={(e) => handlePlayerChange(index, 'name', e.target.value)}
                  style={{ 
                    padding: '8px', 
                    fontSize: '16px', 
                    width: '100%',
                    backgroundColor: '#111827',
                    color: '#e5e7eb',
                    border: '1px solid #374151',
                    borderRadius: '5px'
                  }}
                  placeholder="Enter player name"
                  required
                />
              </div>

              <div style={{ marginBottom: '10px' }}>
                <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                  Faction:
                </label>
                <input
                  type="text"
                  value={player.faction}
                  onChange={(e) => handlePlayerChange(index, 'faction', e.target.value)}
                  style={{ 
                    padding: '8px', 
                    fontSize: '16px', 
                    width: '100%',
                    backgroundColor: '#111827',
                    color: '#e5e7eb',
                    border: '1px solid #374151',
                    borderRadius: '5px'
                  }}
                  placeholder="e.g., The Xxcha Kingdom"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                  Color:
                </label>
                <input
                  type="color"
                  value={player.color}
                  onChange={(e) => handlePlayerChange(index, 'color', e.target.value)}
                  style={{ 
                    padding: '5px', 
                    width: '100px', 
                    height: '40px',
                    backgroundColor: '#111827',
                    border: '1px solid #374151',
                    borderRadius: '5px'
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          style={{
            padding: '15px 30px',
            fontSize: '18px',
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            width: '100%',
            fontWeight: '600',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#1d4ed8';
            e.currentTarget.style.boxShadow = '0 0 20px rgba(37, 99, 235, 0.5)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2563eb';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          Start Game
        </button>
      </form>
    </div>
  );
}
