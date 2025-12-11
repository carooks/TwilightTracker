import { useState } from 'react';
import { Agenda } from '../types';

interface AgendaPhasePanelProps {
  currentRound: number;
  agendas: Agenda[];
  onAddAgenda: (title: string, type: 'Law' | 'Directive' | 'Other', result: string) => void;
  onEndAgendaPhase: () => void;
}

export function AgendaPhasePanel({
  currentRound,
  agendas,
  onAddAgenda,
  onEndAgendaPhase,
}: AgendaPhasePanelProps) {
  const [newAgenda, setNewAgenda] = useState({
    title: '',
    type: 'Law' as 'Law' | 'Directive' | 'Other',
    result: '',
  });

  const handleAddAgenda = () => {
    if (newAgenda.title.trim()) {
      onAddAgenda(newAgenda.title, newAgenda.type, newAgenda.result);
      setNewAgenda({ title: '', type: 'Law', result: '' });
    }
  };

  const currentRoundAgendas = agendas.filter(a => a.roundNumber === currentRound);

  return (
    <div style={{
      backgroundColor: '#0f172a',
      border: '2px solid #8b5cf6',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '24px',
    }}>
      <h2 style={{
        fontSize: '24px',
        fontWeight: 'bold',
        color: '#8b5cf6',
        marginBottom: '16px',
        textAlign: 'center',
      }}>
        🏛️ Agenda Phase
      </h2>
      
      <p style={{
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: '24px',
      }}>
        Resolve galactic agendas
      </p>

      {/* New Agenda Form */}
      <div style={{
        backgroundColor: '#1e293b',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '16px',
      }}>
        <h3 style={{
          fontSize: '16px',
          fontWeight: '600',
          color: '#f1f5f9',
          marginBottom: '12px',
        }}>
          Add Agenda
        </h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            placeholder="Agenda Title"
            value={newAgenda.title}
            onChange={(e) => setNewAgenda({ ...newAgenda, title: e.target.value })}
            style={{
              backgroundColor: '#0f172a',
              color: '#f1f5f9',
              border: '2px solid #334155',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '14px',
            }}
          />
          
          <select
            value={newAgenda.type}
            onChange={(e) => setNewAgenda({ ...newAgenda, type: e.target.value as any })}
            style={{
              backgroundColor: '#0f172a',
              color: '#f1f5f9',
              border: '2px solid #334155',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '14px',
            }}
          >
            <option value="Law">Law</option>
            <option value="Directive">Directive</option>
            <option value="Other">Other</option>
          </select>
          
          <textarea
            placeholder="Result / Notes"
            value={newAgenda.result}
            onChange={(e) => setNewAgenda({ ...newAgenda, result: e.target.value })}
            rows={3}
            style={{
              backgroundColor: '#0f172a',
              color: '#f1f5f9',
              border: '2px solid #334155',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '14px',
              resize: 'vertical',
            }}
          />
          
          <button
            onClick={handleAddAgenda}
            disabled={!newAgenda.title.trim()}
            style={{
              backgroundColor: newAgenda.title.trim() ? '#8b5cf6' : '#334155',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: newAgenda.title.trim() ? 'pointer' : 'not-allowed',
            }}
          >
            Add Agenda
          </button>
        </div>
      </div>

      {/* Agenda History for Current Round */}
      {currentRoundAgendas.length > 0 && (
        <div style={{
          backgroundColor: '#1e293b',
          padding: '16px',
          borderRadius: '8px',
          marginBottom: '16px',
        }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: '#f1f5f9',
            marginBottom: '12px',
          }}>
            Resolved Agendas (Round {currentRound})
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {currentRoundAgendas.map(agenda => (
              <div
                key={agenda.id}
                style={{
                  backgroundColor: '#0f172a',
                  padding: '12px',
                  borderRadius: '6px',
                  border: '1px solid #334155',
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '4px',
                }}>
                  <span style={{
                    color: '#f1f5f9',
                    fontWeight: '600',
                    fontSize: '14px',
                  }}>
                    {agenda.title}
                  </span>
                  <span style={{
                    color: '#8b5cf6',
                    fontSize: '12px',
                    backgroundColor: '#1e293b',
                    padding: '2px 8px',
                    borderRadius: '4px',
                  }}>
                    {agenda.type}
                  </span>
                </div>
                {agenda.result && (
                  <p style={{
                    color: '#94a3b8',
                    fontSize: '12px',
                    marginTop: '4px',
                  }}>
                    {agenda.result}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* End Agenda Phase button */}
      <button
        onClick={onEndAgendaPhase}
        style={{
          width: '100%',
          backgroundColor: '#10b981',
          color: 'white',
          border: '2px solid #10b981',
          borderRadius: '8px',
          padding: '16px',
          fontSize: '18px',
          fontWeight: 'bold',
          cursor: 'pointer',
          boxShadow: '0 0 20px rgba(16, 185, 129, 0.3)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#059669';
          e.currentTarget.style.boxShadow = '0 0 30px rgba(16, 185, 129, 0.5)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#10b981';
          e.currentTarget.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.3)';
        }}
      >
        ✓ Complete Agenda Phase & Start Round {currentRound + 1} →
      </button>
    </div>
  );
}
