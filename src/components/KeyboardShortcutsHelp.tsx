interface KeyboardShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', action: 'Start / end turn' },
  { key: 'Tab  →', action: 'Next tab' },
  { key: 'Shift+Tab  ←', action: 'Previous tab' },
  { key: 'R', action: 'Next round' },
  { key: 'M', action: 'Toggle metrics' },
  { key: 'Ctrl+Z', action: 'Undo' },
  { key: 'F1', action: 'Quick reference' },
  { key: 'F2', action: 'Full rulebook' },
];

/** Keyboard controls card, opened from the game menu. */
export function KeyboardShortcutsHelp({ isOpen, onClose }: KeyboardShortcutsHelpProps) {
  if (!isOpen) return null;
  return (
    <div
      className="pause-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pause-menu__panel" style={{ maxWidth: 420 }}>
        <div className="pause-menu__head">
          <div>
            <div className="hud-label">Controls</div>
            <h2>Keyboard</h2>
          </div>
          <button className="ns-button ns-button--ghost ns-button--icon" onClick={onClose} aria-label="Close" data-sfx="back">
            ✕
          </button>
        </div>
        <div style={{ display: 'grid', gap: 10 }}>
          {SHORTCUTS.map((s) => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <kbd className="keycap">{s.key}</kbd>
              <span style={{ color: 'var(--ns-text-muted)' }}>{s.action}</span>
            </div>
          ))}
        </div>
        <p style={{ color: 'var(--ns-text-dim)', fontSize: '0.8rem', margin: '16px 0 0' }}>Shortcuts work on the Play tab.</p>
      </div>
    </div>
  );
}
