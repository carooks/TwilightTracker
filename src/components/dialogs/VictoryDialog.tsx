import type { Player } from '../../types';
import { HudDialog, dialogActionsStyle, dialogTextStyle } from './HudDialog';

interface VictoryDialogProps {
  player: Player | undefined;
  target: number;
  onShowAwards: () => void;
  onKeepPlaying: () => void;
}

/** Shown once when a player reaches the points needed to win. */
export function VictoryDialog({ player, target, onShowAwards, onKeepPlaying }: VictoryDialogProps) {
  if (!player) return null;
  return (
    <HudDialog title={`${player.name} wins!`} accent={player.color || 'var(--ns-accent-gold)'}>
      <div style={dialogTextStyle}>
        <strong style={{ color: 'var(--ns-text-main)' }}>{player.name}</strong> ({player.faction}) reached{' '}
        {player.victoryPoints} of {target} victory points. The game ends as soon as a player reaches the target.
        <br />
        <br />
        If several players got there at the same moment in the status phase, the one earliest in initiative order
        wins. Keep playing if the points were entered by mistake.
      </div>
      <div style={dialogActionsStyle}>
        <button onClick={onKeepPlaying} className="ns-button ns-button--ghost">
          Keep playing
        </button>
        <button onClick={onShowAwards} className="ns-button ns-button--primary">
          End game and show awards
        </button>
      </div>
    </HudDialog>
  );
}
