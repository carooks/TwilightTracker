import { HudDialog, dialogActionsStyle, dialogTextStyle } from './HudDialog';

interface ReconnectDialogProps {
  roomCode: string;
  playerName: string;
  isHost: boolean;
  busy: boolean;
  onForget: () => void;
  onReconnect: () => void;
}

/** Offered on launch when a saved multiplayer session is found. */
export function ReconnectDialog({ roomCode, playerName, isHost, busy, onForget, onReconnect }: ReconnectDialogProps) {
  return (
    <HudDialog title="Reconnect?" accent="var(--ns-accent-cyan)">
      <div style={dialogTextStyle}>
        Saved multiplayer session found for room <strong style={{ color: 'var(--ns-text-main)' }}>{roomCode}</strong>
        {' '}as <strong style={{ color: 'var(--ns-text-main)' }}>{playerName}</strong>
        {isHost ? ' (Host)' : ''}.
      </div>
      <div style={dialogActionsStyle}>
        <button onClick={onForget} disabled={busy} className="ns-button ns-button--ghost">
          Forget
        </button>
        <button onClick={onReconnect} disabled={busy} className="ns-button ns-button--primary">
          {busy ? 'Reconnecting…' : 'Reconnect'}
        </button>
      </div>
    </HudDialog>
  );
}
