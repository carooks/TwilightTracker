import { useState } from 'react';
import { Player, Objective } from '../types';

interface ObjectivesModalProps {
  player: Player;
  currentRound: number;
  onClose: () => void;
  onAddObjective: (objective: Omit<Objective, 'id' | 'timestamp'>) => void;
  objectives: Objective[];
  onOpenLibrary?: () => void;
}

export function ObjectivesModal({
  player,
  currentRound,
  onClose,
  onAddObjective,
  objectives,
  onOpenLibrary,
}: ObjectivesModalProps) {
  const [objectiveType, setObjectiveType] = useState<'public' | 'secret'>('public');
  const [objectiveName, setObjectiveName] = useState('');
  const [vpValue, setVpValue] = useState(1);
  const [roundScored, setRoundScored] = useState(currentRound);

  const playerObjectives = objectives.filter(obj => obj.playerId === player.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!objectiveName.trim()) {
      alert('Please enter an objective name');
      return;
    }

    onAddObjective({
      playerId: player.id,
      type: objectiveType,
      name: objectiveName,
      vpValue,
      roundScored,
    });

    // Reset form
    setObjectiveName('');
    setVpValue(1);
    setRoundScored(currentRound);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(5, 8, 20, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#0b1020',
          border: '2px solid #374151',
          padding: '30px',
          borderRadius: '8px',
          maxWidth: '600px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
          boxShadow: '0 0 30px rgba(0, 0, 0, 0.8)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, color: '#e5e7eb' }}>
          Objectives - <span style={{ color: player.color }}>{player.name}</span> ({player.faction})
        </h2>

        <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#111827', borderRadius: '5px', border: '1px solid #374151' }}>
          <h3 style={{ marginTop: 0, color: '#fbbf24' }}>Current Stats</h3>
          <p style={{ color: '#9ca3af', margin: 0 }}>
            <strong style={{ color: '#fbbf24' }}>Victory Points:</strong> {player.victoryPoints} | 
            <strong style={{ color: '#06b6d4' }}> Public:</strong> {player.publicObjectivesScored} | 
            <strong style={{ color: '#d946ef' }}> Secret:</strong> {player.secretObjectivesScored}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ marginBottom: '30px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ color: '#e5e7eb', margin: 0 }}>Add New Objective</h3>
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                style={{
                  backgroundColor: '#fbbf24',
                  color: '#000',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  boxShadow: '0 0 10px rgba(251, 191, 36, 0.3)',
                }}
              >
                📜 Browse Library
              </button>
            )}
          </div>
          
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
              Type:
            </label>
            <select
              value={objectiveType}
              onChange={(e) => setObjectiveType(e.target.value as 'public' | 'secret')}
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
              <option value="public">Public</option>
              <option value="secret">Secret</option>
            </select>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
              Objective Name:
            </label>
            <input
              type="text"
              value={objectiveName}
              onChange={(e) => setObjectiveName(e.target.value)}
              placeholder="e.g., Control 6 planets"
              style={{ 
                padding: '8px', 
                fontSize: '16px', 
                width: '100%',
                backgroundColor: '#111827',
                color: '#e5e7eb',
                border: '1px solid #374151',
                borderRadius: '5px'
              }}
              required
            />
          </div>

          <div style={{ marginBottom: '15px', display: 'flex', gap: '15px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                VP Value:
              </label>
              <input
                type="number"
                value={vpValue}
                onChange={(e) => setVpValue(Number(e.target.value))}
                min="1"
                style={{ 
                  padding: '8px', 
                  fontSize: '16px', 
                  width: '100%',
                  backgroundColor: '#111827',
                  color: '#e5e7eb',
                  border: '1px solid #374151',
                  borderRadius: '5px'
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '5px', color: '#9ca3af' }}>
                Round:
              </label>
              <input
                type="number"
                value={roundScored}
                onChange={(e) => setRoundScored(Number(e.target.value))}
                min="1"
                style={{ 
                  padding: '8px', 
                  fontSize: '16px', 
                  width: '100%',
                  backgroundColor: '#111827',
                  color: '#e5e7eb',
                  border: '1px solid #374151',
                  borderRadius: '5px'
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              width: '100%',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#059669';
              e.currentTarget.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#10b981';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            Add Objective
          </button>
        </form>

        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ color: '#e5e7eb' }}>Scored Objectives ({playerObjectives.length})</h3>
          {playerObjectives.length === 0 ? (
            <p style={{ color: '#6b7280' }}>No objectives scored yet</p>
          ) : (
            <div style={{ maxHeight: '200px', overflow: 'auto' }}>
              {playerObjectives.map((obj) => (
                <div
                  key={obj.id}
                  style={{
                    padding: '10px',
                    marginBottom: '8px',
                    backgroundColor: '#111827',
                    borderRadius: '4px',
                    borderLeft: `4px solid ${obj.type === 'public' ? '#06b6d4' : '#d946ef'}`,
                    border: `1px solid ${obj.type === 'public' ? '#06b6d4' : '#d946ef'}`,
                  }}
                >
                  <strong style={{ color: '#e5e7eb' }}>{obj.name}</strong> 
                  <span style={{ color: '#fbbf24', fontWeight: '600' }}> (+{obj.vpValue} VP)</span>
                  <br />
                  <small style={{ color: '#9ca3af' }}>
                    {obj.type === 'public' ? 'Public' : 'Secret'} • Round {obj.roundScored}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#374151',
            color: '#e5e7eb',
            border: '1px solid #4b5563',
            borderRadius: '5px',
            cursor: 'pointer',
            width: '100%',
            fontWeight: '600',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#4b5563';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#374151';
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}
