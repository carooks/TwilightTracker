import { useState } from 'react';
import { FactionPicker } from './factions/FactionPicker';
import { GameSetupForm } from '../types';

interface GameSetupProps {
  onStartGame: (setupData: GameSetupForm) => void;
}

const PRESET_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
  '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
];

type FieldErrors = { name: boolean; faction: boolean }[];

export function GameSetup({ onStartGame }: GameSetupProps) {
  const [playerCount, setPlayerCount] = useState(4);
  const [vpTarget, setVpTarget] = useState(10);
  const [players, setPlayers] = useState(
    Array.from({ length: 4 }, (_, i) => ({
      name: '',
      faction: '',
      color: PRESET_COLORS[i],
    }))
  );
  const [errors, setErrors] = useState<FieldErrors>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePlayerCountChange = (count: number) => {
    setPlayerCount(count);
    const newPlayers = Array.from({ length: count }, (_, i) => ({
      name: players[i]?.name || '',
      faction: players[i]?.faction || '',
      color: players[i]?.color || PRESET_COLORS[i],
    }));
    setPlayers(newPlayers);
    // Trim error state to the new count so we don't leave stale entries around.
    setErrors((prev) => prev.slice(0, count));
  };

  const handlePlayerChange = (
    index: number,
    field: 'name' | 'faction' | 'color',
    value: string
  ) => {
    const newPlayers = [...players];
    newPlayers[index] = { ...newPlayers[index], [field]: value };
    setPlayers(newPlayers);

    // Clear this field's error as soon as the user fixes it.
    if (field !== 'color' && errors[index]?.[field]) {
      setErrors((prev) => {
        const next = [...prev];
        next[index] = { ...next[index], [field]: false };
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Per-field validation so we can highlight offending inputs inline.
    const nextErrors: FieldErrors = players.map((p) => ({
      name: p.name.trim() === '',
      faction: p.faction.trim() === '',
    }));
    const hasErrors = nextErrors.some((row) => row.name || row.faction);

    if (hasErrors) {
      setErrors(nextErrors);
      setErrorMessage('Please fill in a name and faction for every player.');
      return;
    }

    setErrors([]);
    setErrorMessage(null);
    onStartGame({ playerCount, players, vpTarget });
  };

  const fieldError = (index: number, field: 'name' | 'faction') =>
    Boolean(errors[index]?.[field]);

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
          <span style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', color: '#e5e7eb' }}>
            Points to win:
          </span>
          <div role="radiogroup" aria-label="Points to win" style={{ display: 'flex', gap: '10px' }}>
            {[
              { value: 10, label: '10 points', note: 'Standard game' },
              { value: 14, label: '14 points', note: 'Long game' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={vpTarget === opt.value}
                onClick={() => setVpTarget(opt.value)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '6px',
                  border: `2px solid ${vpTarget === opt.value ? '#fbbf24' : '#374151'}`,
                  background: vpTarget === opt.value ? 'rgba(251, 191, 36, 0.12)' : '#111827',
                  color: '#e5e7eb',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontWeight: 600 }}>{opt.label}</div>
                <div style={{ fontSize: '12px', color: '#9ca3af' }}>{opt.note}</div>
              </button>
            ))}
          </div>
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
                  aria-invalid={fieldError(index, 'name')}
                  style={{ 
                    padding: '8px', 
                    fontSize: '16px', 
                    width: '100%',
                    backgroundColor: '#111827',
                    color: '#e5e7eb',
                    border: `1px solid ${fieldError(index, 'name') ? '#ef4444' : '#374151'}`,
                    borderRadius: '5px',
                    outline: 'none',
                    boxShadow: fieldError(index, 'name') ? '0 0 0 2px rgba(239, 68, 68, 0.25)' : 'none',
                  }}
                  placeholder="Enter player name"
                  required
                />
                {fieldError(index, 'name') && (
                  <div style={{ color: '#f87171', fontSize: '12px', marginTop: '4px' }}>
                    Name is required
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '10px' }}>
                <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                  Faction:
                </label>
                <FactionPicker
                  value={player.faction}
                  onChange={(name) => handlePlayerChange(index, 'faction', name)}
                  taken={players.filter((_, i) => i !== index).map((p) => p.faction)}
                  invalid={fieldError(index, 'faction')}
                  inputStyle={{
                    padding: '8px',
                    fontSize: '16px',
                    width: '100%',
                    backgroundColor: '#111827',
                    color: '#e5e7eb',
                    border: `1px solid ${fieldError(index, 'faction') ? '#ef4444' : '#374151'}`,
                    borderRadius: '5px',
                    outline: 'none',
                    boxShadow: fieldError(index, 'faction') ? '0 0 0 2px rgba(239, 68, 68, 0.25)' : 'none',
                  }}
                />
                {fieldError(index, 'faction') && (
                  <div style={{ color: '#f87171', fontSize: '12px', marginTop: '4px' }}>
                    Faction is required
                  </div>
                )}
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

        {errorMessage && (
          <div
            role="alert"
            style={{
              marginBottom: '15px',
              padding: '12px 16px',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              color: '#fca5a5',
              borderRadius: '6px',
              fontSize: '14px',
            }}
          >
            {errorMessage}
          </div>
        )}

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
