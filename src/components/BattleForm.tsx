import { useState } from 'react';
import { Battle, Phase, Player } from '../types';

interface BattleFormProps {
  players: Player[];
  currentRound: number;
  currentPhase: Phase;
  onClose: () => void;
  onAddBattle: (battle: Omit<Battle, 'id' | 'timestamp'>) => void;
}

export function BattleForm({
  players,
  currentRound,
  currentPhase,
  onClose,
  onAddBattle,
}: BattleFormProps) {
  const [roundNumber, setRoundNumber] = useState(currentRound);
  const [phase, setPhase] = useState<Phase>(currentPhase);
  const [location, setLocation] = useState('');
  const [attackerPlayerId, setAttackerPlayerId] = useState(players[0]?.id || '');
  const [defenderPlayerId, setDefenderPlayerId] = useState(players[1]?.id || '');
  const [winnerPlayerId, setWinnerPlayerId] = useState('');
  const [attackerFleets, setAttackerFleets] = useState('');
  const [defenderFleets, setDefenderFleets] = useState('');
  const [notes, setNotes] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  // Advanced fields
  const [attackerUnitsBefore, setAttackerUnitsBefore] = useState('');
  const [defenderUnitsBefore, setDefenderUnitsBefore] = useState('');
  const [attackerUnitsAfter, setAttackerUnitsAfter] = useState('');
  const [defenderUnitsAfter, setDefenderUnitsAfter] = useState('');
  const [attackerLossesSummary, setAttackerLossesSummary] = useState('');
  const [defenderLossesSummary, setDefenderLossesSummary] = useState('');
  const [keyEventsText, setKeyEventsText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!location.trim()) {
      alert('Please enter a battle location');
      return;
    }

    if (!winnerPlayerId) {
      alert('Please select a winner');
      return;
    }

    const loserPlayerId =
      winnerPlayerId === attackerPlayerId ? defenderPlayerId : attackerPlayerId;

    // Parse key events from comma-separated text
    const keyEvents = keyEventsText
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0);

    onAddBattle({
      roundNumber,
      phase,
      location,
      attackerPlayerId,
      defenderPlayerId,
      winnerPlayerId,
      loserPlayerId,
      attackerFleets,
      defenderFleets,
      notes,
      attackerUnitsBefore: attackerUnitsBefore || undefined,
      defenderUnitsBefore: defenderUnitsBefore || undefined,
      attackerUnitsAfter: attackerUnitsAfter || undefined,
      defenderUnitsAfter: defenderUnitsAfter || undefined,
      attackerLossesSummary: attackerLossesSummary || undefined,
      defenderLossesSummary: defenderLossesSummary || undefined,
      keyEvents: keyEvents.length > 0 ? keyEvents : undefined,
    });

    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '8px',
          maxWidth: '600px',
          width: '90%',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0 }}>Log Battle</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', gap: '15px', marginBottom: '15px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px' }}>
                Round:
              </label>
              <input
                type="number"
                value={roundNumber}
                onChange={(e) => setRoundNumber(Number(e.target.value))}
                min="1"
                style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px' }}>Phase:</label>
              <select
                value={phase}
                onChange={(e) => setPhase(e.target.value as Phase)}
                style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              >
                <option value="Strategy">Strategy</option>
                <option value="Action">Action</option>
                <option value="Status">Status</option>
                <option value="Agenda">Agenda</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px' }}>
              Location:
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Mecatol Rex, Empty Space NE of Saar"
              style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '15px', marginBottom: '15px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px' }}>
                Attacker:
              </label>
              <select
                value={attackerPlayerId}
                onChange={(e) => setAttackerPlayerId(e.target.value)}
                style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.faction})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px' }}>
                Defender:
              </label>
              <select
                value={defenderPlayerId}
                onChange={(e) => setDefenderPlayerId(e.target.value)}
                style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.faction})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px' }}>Winner:</label>
            <select
              value={winnerPlayerId}
              onChange={(e) => setWinnerPlayerId(e.target.value)}
              style={{ padding: '8px', fontSize: '16px', width: '100%' }}
              required
            >
              <option value="">-- Select Winner --</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.faction})
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px' }}>
              Attacker Fleets (optional):
            </label>
            <input
              type="text"
              value={attackerFleets}
              onChange={(e) => setAttackerFleets(e.target.value)}
              placeholder="e.g., 2 Dreadnoughts, 1 Carrier, 4 Fighters"
              style={{ padding: '8px', fontSize: '16px', width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px' }}>
              Defender Fleets (optional):
            </label>
            <input
              type="text"
              value={defenderFleets}
              onChange={(e) => setDefenderFleets(e.target.value)}
              placeholder="e.g., 1 War Sun, 3 Destroyers"
              style={{ padding: '8px', fontSize: '16px', width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '5px' }}>
              Notes (optional):
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details about the battle..."
              style={{
                padding: '8px',
                fontSize: '16px',
                width: '100%',
                minHeight: '80px',
                fontFamily: 'inherit',
              }}
            />
          </div>

          {/* Advanced Details Toggle */}
          <div style={{ marginBottom: '15px' }}>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{
                padding: '8px 16px',
                fontSize: '14px',
                backgroundColor: 'transparent',
                color: '#2196F3',
                border: '1px solid #2196F3',
                borderRadius: '5px',
                cursor: 'pointer',
              }}
            >
              {showAdvanced ? '▼ Hide' : '▶ Show'} Advanced Battle Details
            </button>
          </div>

          {/* Advanced Fields */}
          {showAdvanced && (
            <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f5f5f5', borderRadius: '5px' }}>
              <h4 style={{ marginTop: 0 }}>Detailed Unit Tracking</h4>
              
              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Attacker Units Before:
                </label>
                <textarea
                  value={attackerUnitsBefore}
                  onChange={(e) => setAttackerUnitsBefore(e.target.value)}
                  placeholder="e.g., 2 Dreadnoughts, 1 Carrier, 4 Fighters, 2 Infantry"
                  style={{ padding: '8px', fontSize: '14px', width: '100%', minHeight: '60px', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Attacker Units After:
                </label>
                <textarea
                  value={attackerUnitsAfter}
                  onChange={(e) => setAttackerUnitsAfter(e.target.value)}
                  placeholder="Remaining units after battle"
                  style={{ padding: '8px', fontSize: '14px', width: '100%', minHeight: '60px', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Attacker Losses:
                </label>
                <input
                  type="text"
                  value={attackerLossesSummary}
                  onChange={(e) => setAttackerLossesSummary(e.target.value)}
                  placeholder="e.g., 1 Dreadnought, 3 Fighters"
                  style={{ padding: '8px', fontSize: '14px', width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Defender Units Before:
                </label>
                <textarea
                  value={defenderUnitsBefore}
                  onChange={(e) => setDefenderUnitsBefore(e.target.value)}
                  placeholder="e.g., 1 War Sun, 3 Destroyers, 6 Fighters"
                  style={{ padding: '8px', fontSize: '14px', width: '100%', minHeight: '60px', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Defender Units After:
                </label>
                <textarea
                  value={defenderUnitsAfter}
                  onChange={(e) => setDefenderUnitsAfter(e.target.value)}
                  placeholder="Remaining units after battle"
                  style={{ padding: '8px', fontSize: '14px', width: '100%', minHeight: '60px', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Defender Losses:
                </label>
                <input
                  type="text"
                  value={defenderLossesSummary}
                  onChange={(e) => setDefenderLossesSummary(e.target.value)}
                  placeholder="e.g., 1 War Sun, 2 Destroyers"
                  style={{ padding: '8px', fontSize: '14px', width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '0' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>
                  Key Events (comma-separated):
                </label>
                <input
                  type="text"
                  value={keyEventsText}
                  onChange={(e) => setKeyEventsText(e.target.value)}
                  placeholder="e.g., Direct Hit, War Sun destroyed, Retreat"
                  style={{ padding: '8px', fontSize: '14px', width: '100%' }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="submit"
              style={{
                flex: 1,
                padding: '10px 20px',
                fontSize: '16px',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
              }}
            >
              Save Battle
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '10px 20px',
                fontSize: '16px',
                backgroundColor: '#666',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
