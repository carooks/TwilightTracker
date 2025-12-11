import { useAudio } from '../hooks/useAudio';

export function AudioControls() {
  const audio = useAudio();

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        backgroundColor: '#0b1020',
        border: '2px solid #374151',
        borderRadius: '12px',
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        zIndex: 1000,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
      }}
    >
      {/* Mute Toggle */}
      <button
        onClick={() => {
          audio.toggleMute();
          audio.play('button-click', { volume: 0.3 });
        }}
        style={{
          backgroundColor: 'transparent',
          border: 'none',
          cursor: 'pointer',
          fontSize: '24px',
          padding: '4px',
          display: 'flex',
          alignItems: 'center',
          transition: 'transform 0.1s',
        }}
        onMouseDown={(e) => {
          e.currentTarget.style.transform = 'scale(0.9)';
        }}
        onMouseUp={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
        }}
        title={audio.isMuted ? 'Unmute' : 'Mute'}
      >
        {audio.isMuted ? '🔇' : '🔊'}
      </button>

      {/* Volume Slider */}
      {!audio.isMuted && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="range"
            min="0"
            max="100"
            value={audio.masterVolume * 100}
            onChange={(e) => {
              const newVolume = parseInt(e.target.value) / 100;
              audio.setVolume(newVolume);
            }}
            style={{
              width: '80px',
              accentColor: '#8b5cf6',
              cursor: 'pointer',
            }}
            title="Volume"
          />
          <span
            style={{
              color: '#94a3b8',
              fontSize: '12px',
              fontWeight: '600',
              minWidth: '35px',
            }}
          >
            {Math.round(audio.masterVolume * 100)}%
          </span>
        </div>
      )}

      {/* Test Sound Button */}
      <button
        onClick={() => audio.play('notification')}
        style={{
          backgroundColor: '#374151',
          border: 'none',
          borderRadius: '6px',
          color: '#94a3b8',
          cursor: 'pointer',
          fontSize: '11px',
          padding: '6px 10px',
          fontWeight: '600',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#4b5563';
          e.currentTarget.style.color = '#e2e8f0';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#374151';
          e.currentTarget.style.color = '#94a3b8';
        }}
        title="Test audio"
      >
        🔔 Test
      </button>
    </div>
  );
}
