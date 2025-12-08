import { useState } from 'react';

interface ModeSelectionProps {
  onSelectMode: (mode: 'solo' | 'host' | 'join') => void;
}

export function ModeSelection({ onSelectMode }: ModeSelectionProps) {
  const [hoveredMode, setHoveredMode] = useState<string | null>(null);

  const modes = [
    {
      id: 'solo',
      title: '🖥️ Solo Mode',
      description: 'Track your game on this device only',
      color: '#8b5cf6',
    },
    {
      id: 'host',
      title: '🎮 Host Game',
      description: 'Create a multiplayer room with QR code',
      color: '#fbbf24',
    },
    {
      id: 'join',
      title: '📱 Join Game',
      description: 'Join an existing room with a code',
      color: '#14b8a6',
    },
  ];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(5, 8, 20, 0.95)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10000,
      backgroundImage: 'url(/background.png)',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundAttachment: 'fixed',
    }}>
      <div style={{
        maxWidth: '900px',
        width: '90%',
        padding: '40px',
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h1 style={{
            fontSize: '48px',
            fontWeight: 'bold',
            background: 'linear-gradient(135deg, #fbbf24 0%, #8b5cf6 50%, #14b8a6 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: '16px',
          }}>
            Twilight Imperium Tracker
          </h1>
          <p style={{
            color: '#94a3b8',
            fontSize: '18px',
          }}>
            Choose your game mode
          </p>
        </div>

        {/* Mode Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '24px',
        }}>
          {modes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => onSelectMode(mode.id as any)}
              onMouseEnter={() => setHoveredMode(mode.id)}
              onMouseLeave={() => setHoveredMode(null)}
              style={{
                backgroundColor: hoveredMode === mode.id ? '#111827' : '#0b1020',
                border: `3px solid ${mode.color}`,
                borderRadius: '16px',
                padding: '32px 24px',
                cursor: 'pointer',
                transition: 'all 0.3s',
                transform: hoveredMode === mode.id ? 'translateY(-8px) scale(1.05)' : 'none',
                boxShadow: hoveredMode === mode.id 
                  ? `0 20px 40px ${mode.color}40` 
                  : `0 8px 16px rgba(0, 0, 0, 0.3)`,
              }}
            >
              <h2 style={{
                fontSize: '28px',
                fontWeight: 'bold',
                color: mode.color,
                marginBottom: '12px',
                textShadow: `0 0 20px ${mode.color}80`,
              }}>
                {mode.title}
              </h2>
              <p style={{
                color: '#94a3b8',
                fontSize: '14px',
                lineHeight: '1.6',
              }}>
                {mode.description}
              </p>
            </button>
          ))}
        </div>

        {/* Info Footer */}
        <div style={{
          marginTop: '48px',
          textAlign: 'center',
          color: '#64748b',
          fontSize: '12px',
        }}>
          <p>💡 Multiplayer mode requires the backend server to be running</p>
          <p style={{ marginTop: '4px' }}>
            Start with: <code style={{ 
              backgroundColor: '#111827', 
              padding: '2px 8px', 
              borderRadius: '4px',
              color: '#fbbf24',
            }}>
              cd server && npm start
            </code>
          </p>
        </div>
      </div>
    </div>
  );
}
