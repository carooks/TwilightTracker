import type { Player } from '../../types';
import { formatTime } from '../../hooks/useGameTimer';
import { flagshipSprite, nearestFleetColor } from '../../lib/playerColors';
import { strategyCardFromLabel } from '../../data/strategyCards';

interface TurnConsoleProps {
  player: Player;
  turnRunning: boolean;
  turnTimeMs: number;
  allPassed: boolean;
  passedCount: number;
  playerCount: number;
  onStartTurn: () => void;
  onEndTurn: () => void;
  onPass: () => void;
  onProceedToStatus: () => void;
}

/** Action-phase spotlight: whose turn it is, their clock and the big turn buttons. */
export function TurnConsole({
  player,
  turnRunning,
  turnTimeMs,
  allPassed,
  passedCount,
  playerCount,
  onStartTurn,
  onEndTurn,
  onPass,
  onProceedToStatus,
}: TurnConsoleProps) {
  const fleet = nearestFleetColor(player.color);
  const card = strategyCardFromLabel(player.strategyCard);

  if (allPassed) {
    return (
      <section className="turn-console turn-console--done" aria-label="Action phase complete">
        <div className="turn-console__done">
          <div className="hud-label">Action Phase</div>
          <h2>All commanders have passed</h2>
          <p>Time to score objectives in the Status phase.</p>
          <button className="ns-button ns-button--primary ns-button--xl" onClick={onProceedToStatus} data-sfx="none">
            Proceed to Status ▶
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`turn-console${turnRunning ? ' is-running' : ''}`}
      style={{ ['--fleet' as string]: fleet.hex }}
      aria-label={`${player.name}'s turn`}
    >
      <div className="turn-console__art" aria-hidden="true">
        <img src={flagshipSprite(player.color)} alt="" key={player.id} />
      </div>
      <div className="turn-console__who">
        <div className="turn-console__kicker">
          {turnRunning ? 'Now playing' : 'Up next'} · {passedCount}/{playerCount} passed
        </div>
        <h2 className="turn-console__name" key={player.id}>
          {player.name}
        </h2>
        <div className="turn-console__meta">
          {player.faction && <span>{player.faction}</span>}
          {card && (
            <span className="sc-chip" style={{ ['--sc' as string]: card.color }}>
              <b>{card.number}</b>
              {card.name}
            </span>
          )}
          {player.hasPassed && <span className="tag tag--passed">Passed</span>}
        </div>
      </div>
      <div className="turn-console__clock" aria-label="Turn time">
        <span className="turn-console__clock-label">Turn</span>
        <span className="turn-console__clock-time">{turnRunning ? formatTime(turnTimeMs) : '--:--:--'}</span>
      </div>
      <div className="turn-console__actions">
        {!turnRunning ? (
          <button onClick={onStartTurn} disabled={player.hasPassed} className="ns-button ns-button--success ns-button--xl" data-sfx="none">
            ▶ Start Turn
          </button>
        ) : (
          <>
            <button onClick={onEndTurn} className="ns-button ns-button--primary ns-button--xl" data-sfx="none">
              End Turn ▶
            </button>
            <button onClick={onPass} disabled={player.hasPassed} className="ns-button ns-button--warning ns-button--xl" data-sfx="none">
              Pass
            </button>
          </>
        )}
      </div>
    </section>
  );
}
