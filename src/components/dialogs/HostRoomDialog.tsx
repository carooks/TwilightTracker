import { HudDialog, dialogActionsStyle, dialogTextStyle } from './HudDialog';

interface HostRoomDialogProps {
  roomCode: string;
  onRoomCodeChange: (code: string) => void;
  busy: boolean;
  onCreateNew: () => void;
  onRejoin: () => void;
  onCancel: () => void;
}

/** Host menu: create a new room or rejoin an existing one by code. */
export function HostRoomDialog({ roomCode, onRoomCodeChange, busy, onCreateNew, onRejoin, onCancel }: HostRoomDialogProps) {
  return (
    <HudDialog title="Host Multiplayer" accent="var(--ns-accent-amber)" zIndex={10002}>
      <div style={dialogTextStyle}>
        Create a new room, or rejoin an existing room by code using the saved host record.
      </div>

      <button
        type="button"
        className="ns-button ns-button--primary"
        disabled={busy}
        onClick={onCreateNew}
        style={{ width: '100%', marginBottom: '14px' }}
      >
        Create New Room
      </button>

      <div className="hud-label" style={{ marginBottom: '8px' }}>
        // Or rejoin by code
      </div>
      <input
        value={roomCode}
        onChange={(e) => onRoomCodeChange(e.target.value)}
        placeholder="ABC123"
        aria-label="Room code"
        className="ns-input"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          fontFamily: 'var(--ns-font-mono)',
          letterSpacing: '4px',
          textTransform: 'uppercase',
          marginBottom: '18px',
        }}
        maxLength={6}
        disabled={busy}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onRejoin();
        }}
      />
      <div style={dialogActionsStyle}>
        <button type="button" className="ns-button ns-button--ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="ns-button ns-button--primary" disabled={busy} onClick={onRejoin}>
          {busy ? 'Rejoining…' : 'Rejoin Existing'}
        </button>
      </div>
    </HudDialog>
  );
}
