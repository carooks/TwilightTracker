import { useState } from 'react';

export function KeyboardShortcutsHelp() {
  const [isVisible, setIsVisible] = useState(false);

  const shortcuts = [
    { key: 'Space', action: 'Start/End Turn' },
    { key: 'Tab / →', action: 'Next Tab' },
    { key: 'Shift+Tab / ←', action: 'Previous Tab' },
    { key: 'R', action: 'Next Round' },
    { key: 'M', action: 'Toggle Metrics' },
    { key: 'Ctrl+Z', action: 'Undo' },
    { key: 'F1', action: 'Quick Reference' },
    { key: 'F2', action: 'Full Rulebook' },
  ];

  return (
    <>
      {/* Help Button */}
      <button
        onClick={() => setIsVisible(!isVisible)}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          width: '50px',
          height: '50px',
          borderRadius: '50%',
          backgroundColor: '#2563eb',
          color: 'white',
          border: '2px solid #1d4ed8',
          fontSize: '24px',
          fontWeight: 'bold',
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(37, 99, 235, 0.5)',
          transition: 'all 0.2s',
          zIndex: 9998,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.1)';
          e.currentTarget.style.boxShadow = '0 6px 16px rgba(37, 99, 235, 0.7)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 4px 12px rgba(37, 99, 235, 0.5)';
        }}
      >
        ?
      </button>

      {/* Shortcuts Overlay */}
      {isVisible && (
        <div
          style={{
            position: 'fixed',
            bottom: '80px',
            right: '20px',
            backgroundColor: '#0b1020',
            border: '2px solid #374151',
            borderRadius: '8px',
            padding: '20px',
            boxShadow: '0 0 30px rgba(0, 0, 0, 0.8)',
            zIndex: 9998,
            minWidth: '280px',
          }}
        >
          <h3 style={{ margin: '0 0 15px 0', color: '#fbbf24', fontSize: '18px' }}>
            ⌨️ Keyboard Shortcuts
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {shortcuts.map((shortcut, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '15px',
                }}
              >
                <kbd
                  style={{
                    backgroundColor: '#111827',
                    border: '1px solid #374151',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    color: '#06b6d4',
                    fontWeight: 'bold',
                    minWidth: '80px',
                    textAlign: 'center',
                  }}
                >
                  {shortcut.key}
                </kbd>
                <span style={{ color: '#9ca3af', fontSize: '14px', flex: 1 }}>
                  {shortcut.action}
                </span>
              </div>
            ))}
          </div>
          <div
            style={{
              marginTop: '15px',
              paddingTop: '15px',
              borderTop: '1px solid #374151',
              color: '#6b7280',
              fontSize: '12px',
            }}
          >
            Shortcuts only work on Tracker tab
          </div>
        </div>
      )}
    </>
  );
}
