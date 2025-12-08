import { useState, useMemo } from 'react';
import objectivesData from '../data/objectives.json';

export interface ObjectiveCard {
  name: string;
  type: 'Stage I' | 'Stage II' | 'Secret';
  timing: string | null;
  description: string;
  vp: number;
}

interface ObjectiveLibraryProps {
  onClose: () => void;
  onSelectObjective: (objective: ObjectiveCard) => void;
  selectedObjectives?: string[]; // Array of objective names already selected
}

export function ObjectiveLibrary({ onClose, onSelectObjective, selectedObjectives = [] }: ObjectiveLibraryProps) {
  const [filter, setFilter] = useState<'All' | 'Stage I' | 'Stage II' | 'Secret'>('All');
  const [searchTerm, setSearchTerm] = useState('');

  const objectives = objectivesData as ObjectiveCard[];

  const filteredObjectives = useMemo(() => {
    return objectives.filter(obj => {
      const matchesFilter = filter === 'All' || obj.type === filter;
      const matchesSearch = obj.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           obj.description.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [filter, searchTerm]);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'Stage I': return '#14b8a6';
      case 'Stage II': return '#8b5cf6';
      case 'Secret': return '#f59e0b';
      default: return '#64748b';
    }
  };

  const counts = {
    'Stage I': objectives.filter(o => o.type === 'Stage I').length,
    'Stage II': objectives.filter(o => o.type === 'Stage II').length,
    'Secret': objectives.filter(o => o.type === 'Secret').length,
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.9)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10002,
      padding: '20px',
      backdropFilter: 'blur(8px)',
    }}>
      <div style={{
        backgroundColor: '#0b1020',
        border: '2px solid #fbbf24',
        borderRadius: '16px',
        maxWidth: '1200px',
        width: '100%',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 0 40px rgba(251, 191, 36, 0.3)',
      }}>
        {/* Header */}
        <div style={{
          padding: '24px',
          borderBottom: '2px solid #374151',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <h2 style={{
              color: '#fbbf24',
              fontSize: '28px',
              fontWeight: 'bold',
              marginBottom: '8px',
              textShadow: '0 0 20px rgba(251, 191, 36, 0.5)',
            }}>
              📜 Objective Library
            </h2>
            <p style={{ color: '#94a3b8', fontSize: '14px' }}>
              {objectives.length} total objectives • Select to score or add to game
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              backgroundColor: '#1e293b',
              color: '#94a3b8',
              border: '2px solid #334155',
              borderRadius: '8px',
              padding: '10px 20px',
              fontSize: '16px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* Filters & Search */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #374151',
          display: 'flex',
          gap: '16px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}>
          {/* Type Filters */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {(['All', 'Stage I', 'Stage II', 'Secret'] as const).map(type => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                style={{
                  backgroundColor: filter === type ? getTypeColor(type === 'All' ? 'Stage I' : type) : '#1e293b',
                  color: filter === type ? '#000' : '#94a3b8',
                  border: `2px solid ${filter === type ? getTypeColor(type === 'All' ? 'Stage I' : type) : '#334155'}`,
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {type} {type !== 'All' && `(${counts[type]})`}
              </button>
            ))}
          </div>

          {/* Search */}
          <input
            type="text"
            placeholder="Search objectives..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              flex: 1,
              minWidth: '200px',
              backgroundColor: '#111827',
              border: '2px solid #334155',
              borderRadius: '8px',
              padding: '10px 16px',
              color: '#f1f5f9',
              fontSize: '14px',
            }}
          />
        </div>

        {/* Objectives Grid */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px',
        }}>
          {filteredObjectives.length === 0 ? (
            <div style={{
              textAlign: 'center',
              color: '#64748b',
              padding: '60px 20px',
              fontSize: '16px',
            }}>
              No objectives found matching your criteria
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: '16px',
            }}>
              {filteredObjectives.map((objective) => {
                const isSelected = selectedObjectives.includes(objective.name);
                const typeColor = getTypeColor(objective.type);
                
                return (
                  <button
                    key={objective.name}
                    onClick={() => onSelectObjective(objective)}
                    style={{
                      backgroundColor: isSelected ? `${typeColor}20` : '#111827',
                      border: `2px solid ${isSelected ? typeColor : '#334155'}`,
                      borderRadius: '12px',
                      padding: '16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      position: 'relative',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = typeColor;
                        e.currentTarget.style.backgroundColor = `${typeColor}10`;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = '#334155';
                        e.currentTarget.style.backgroundColor = '#111827';
                      }
                    }}
                  >
                    {/* Header */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '12px',
                    }}>
                      <div style={{
                        backgroundColor: typeColor,
                        color: '#000',
                        padding: '4px 12px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}>
                        {objective.type}
                      </div>
                      <div style={{
                        backgroundColor: '#fbbf24',
                        color: '#000',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        fontSize: '14px',
                        fontWeight: '700',
                      }}>
                        {objective.vp} VP
                      </div>
                    </div>

                    {/* Name */}
                    <h3 style={{
                      color: isSelected ? typeColor : '#f1f5f9',
                      fontSize: '16px',
                      fontWeight: '700',
                      marginBottom: '8px',
                      lineHeight: '1.3',
                    }}>
                      {objective.name}
                    </h3>

                    {/* Timing */}
                    {objective.timing && (
                      <div style={{
                        color: '#fbbf24',
                        fontSize: '12px',
                        fontWeight: '600',
                        marginBottom: '8px',
                      }}>
                        ⏰ {objective.timing}
                      </div>
                    )}

                    {/* Description */}
                    <p style={{
                      color: '#94a3b8',
                      fontSize: '13px',
                      lineHeight: '1.5',
                      margin: 0,
                    }}>
                      {objective.description}
                    </p>

                    {/* Selected Indicator */}
                    {isSelected && (
                      <div style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        backgroundColor: typeColor,
                        color: '#000',
                        borderRadius: '50%',
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '14px',
                        fontWeight: 'bold',
                      }}>
                        ✓
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Stats */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid #374151',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: '#94a3b8',
          fontSize: '14px',
        }}>
          <div>
            Showing {filteredObjectives.length} of {objectives.length} objectives
          </div>
          {selectedObjectives.length > 0 && (
            <div style={{ color: '#fbbf24', fontWeight: '600' }}>
              {selectedObjectives.length} selected
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
