import { useState } from 'react';
import { quickReferenceData, unitStats } from '../utils/quickReference';

interface QuickReferenceCardProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickReferenceCard({ isOpen, onClose }: QuickReferenceCardProps) {
  const [activeSection, setActiveSection] = useState<string>('combat');

  if (!isOpen) return null;

  const sections = [
    { key: 'combat', label: '⚔️ Space Combat' },
    { key: 'groundCombat', label: '🪖 Ground Combat' },
    { key: 'actionPhase', label: '🎯 Tactical Action' },
    { key: 'statusPhase', label: '✅ Status Phase' },
    { key: 'objectives', label: '🏆 Objectives' },
    { key: 'strategyCards', label: '🎴 Strategy Cards' },
    { key: 'units', label: '🚀 Unit Stats' },
    { key: 'discordantStars', label: '⭐ Discordant Stars' },
  ];

  const renderContent = () => {
    if (activeSection === 'units') {
      return (
        <div>
          <h3 style={{ color: '#fbbf24', marginTop: 0, fontSize: '20px' }}>Unit Combat Values</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#111827', color: '#fbbf24' }}>
                  <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Unit</th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Combat</th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Cost</th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Move</th>
                  <th style={{ padding: '8px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Capacity</th>
                  <th style={{ padding: '8px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Special</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(unitStats).map(([unit, stats], idx) => (
                  <tr
                    key={unit}
                    style={{
                      backgroundColor: idx % 2 === 0 ? '#0b1020' : '#111827',
                    }}
                  >
                    <td style={{ padding: '8px', borderBottom: '1px solid #374151', color: '#e5e7eb', fontWeight: 'bold' }}>
                      {unit.charAt(0).toUpperCase() + unit.slice(1)}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid #374151', color: '#10b981' }}>
                      {stats.combat}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid #374151', color: '#fbbf24' }}>
                      {stats.cost}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid #374151', color: '#06b6d4' }}>
                      {stats.move || '-'}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'center', borderBottom: '1px solid #374151', color: '#9ca3af' }}>
                      {stats.capacity || '-'}
                    </td>
                    <td style={{ padding: '8px', borderBottom: '1px solid #374151', color: '#9ca3af', fontSize: '11px' }}>
                      {(stats as any).afb && `AFB: ${(stats as any).afb}`}
                      {(stats as any).bombard && `Bombard: ${(stats as any).bombard}`}
                      {(stats as any).production && `Production: ${(stats as any).production}`}
                      {!(stats as any).afb && !(stats as any).bombard && !(stats as any).production && '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    const data = quickReferenceData[activeSection as keyof typeof quickReferenceData];
    if (!data) return null;

    return (
      <div>
        <h3 style={{ color: '#fbbf24', marginTop: 0, fontSize: '20px' }}>{data.title}</h3>
        
        {'steps' in data && data.steps && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{ color: '#06b6d4', fontWeight: 'bold', marginBottom: '10px', fontSize: '14px' }}>
              Steps:
            </div>
            <ol style={{ margin: 0, paddingLeft: '20px', color: '#e5e7eb', lineHeight: '1.8' }}>
              {data.steps.map((step: string, idx: number) => (
                <li key={idx} style={{ marginBottom: '6px' }}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {Object.entries(data).map(([key, value]) => {
          if (key === 'title' || key === 'steps' || key === 'notes') return null;
          return (
            <div key={key} style={{ marginBottom: '12px' }}>
              <span style={{ color: '#06b6d4', fontWeight: 'bold' }}>
                {key.charAt(0).toUpperCase() + key.slice(1)}:
              </span>{' '}
              <span style={{ color: '#e5e7eb' }}>{value as string}</span>
            </div>
          );
        })}

        {data.notes && (
          <div
            style={{
              marginTop: '15px',
              padding: '12px',
              backgroundColor: '#111827',
              border: '1px solid #374151',
              borderRadius: '4px',
              borderLeft: '4px solid #fbbf24',
            }}
          >
            <div style={{ color: '#fbbf24', fontWeight: 'bold', fontSize: '12px', marginBottom: '4px' }}>
              💡 NOTE
            </div>
            <div style={{ color: '#9ca3af', fontSize: '13px' }}>{data.notes}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        backgroundColor: '#0b1020',
        border: '2px solid #374151',
        borderRadius: '8px',
        boxShadow: '0 0 40px rgba(0, 0, 0, 0.8)',
        zIndex: 9999,
        width: '90%',
        maxWidth: '700px',
        maxHeight: '80vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '15px 20px',
          borderBottom: '1px solid #374151',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h2 style={{ margin: 0, color: '#fbbf24', fontSize: '22px' }}>
          📚 Quick Reference
        </h2>
        <button
          onClick={onClose}
          style={{
            padding: '6px 12px',
            fontSize: '16px',
            backgroundColor: '#dc2626',
            color: 'white',
            border: '1px solid #991b1b',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          ✕
        </button>
      </div>

      {/* Section Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          padding: '15px 20px',
          borderBottom: '1px solid #374151',
          overflowX: 'auto',
          flexWrap: 'wrap',
        }}
      >
        {sections.map((section) => (
          <button
            key={section.key}
            onClick={() => setActiveSection(section.key)}
            style={{
              padding: '8px 12px',
              fontSize: '13px',
              backgroundColor: activeSection === section.key ? '#2563eb' : '#111827',
              color: activeSection === section.key ? 'white' : '#9ca3af',
              border: `1px solid ${activeSection === section.key ? '#1d4ed8' : '#374151'}`,
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: activeSection === section.key ? 'bold' : 'normal',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap',
            }}
          >
            {section.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          padding: '20px',
          overflowY: 'auto',
          color: '#e5e7eb',
        }}
      >
        {renderContent()}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '12px 20px',
          borderTop: '1px solid #374151',
          backgroundColor: '#111827',
          borderRadius: '0 0 8px 8px',
          fontSize: '12px',
          color: '#6b7280',
          textAlign: 'center',
        }}
      >
        Press <kbd style={{ padding: '2px 6px', backgroundColor: '#0b1020', border: '1px solid #374151', borderRadius: '3px' }}>F1</kbd> or click 📖 Rules for full rulebook
      </div>
    </div>
  );
}
