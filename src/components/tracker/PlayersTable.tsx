import { useEffect, useRef, useState } from 'react';
import type { GameState, Player } from '../../types';
import { FactionCardModal } from '../factions/FactionCard';
import { formatTime } from '../../hooks/useGameTimer';
import { flagshipSprite, nearestFleetColor } from '../../lib/playerColors';
import { strategyCardFromLabel } from '../../data/strategyCards';
import { playSfx } from '../../lib/sfx';

export interface PlayersTableProps {
  gameState: GameState;
  orderedPlayers: Player[];
  currentPlayer: Player;
  setSelectedPlayerId: (playerId: string | null) => void;
  handleSetCurrentPlayer: (playerIndex: number) => void;
  handleAdjustVP: (playerId: string, amount: number) => void;
  vpTarget: number;
  onChangeVpTarget: (target: number) => void;
}

/** The players as a row of fleet cards: ship art, VP track, stats and actions. */
export function PlayersTable({
  gameState,
  orderedPlayers,
  currentPlayer,
  setSelectedPlayerId,
  handleSetCurrentPlayer,
  handleAdjustVP,
  vpTarget,
  onChangeVpTarget,
}: PlayersTableProps) {
  const [factionCard, setFactionCard] = useState<Player | null>(null);
  const topVp = Math.max(0, ...gameState.players.map((p) => p.victoryPoints));

  return (
    <section className="roster" aria-label="Players">
      <div className="roster__head">
        <h2 className="section-title">Fleet Command</h2>
        <label className="roster__target">
          <span>Victory at</span>
          <select aria-label="Points to win" value={vpTarget} onChange={(e) => onChangeVpTarget(Number(e.target.value))}>
            {[...new Set([10, 12, 14, vpTarget])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n} VP
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="roster__grid">
        {orderedPlayers.map((player, order) => {
          const originalIndex = gameState.players.findIndex((p) => p.id === player.id);
          return (
            <FleetCard
              key={player.id}
              player={player}
              order={order + 1}
              showOrder={gameState.currentPhase === 'Action' && gameState.turnOrder.length > 0}
              isActive={player.id === currentPlayer.id}
              isSpeaker={gameState.speakerPlayerId === player.id}
              isLeader={topVp > 0 && player.victoryPoints === topVp}
              vpTarget={vpTarget}
              onOpenObjectives={() => setSelectedPlayerId(player.id)}
              onSetActive={() => handleSetCurrentPlayer(originalIndex)}
              onAdjustVP={(n) => handleAdjustVP(player.id, n)}
              onShowFaction={() => setFactionCard(player)}
            />
          );
        })}
      </div>
      {factionCard && (
        <FactionCardModal factionName={factionCard.faction} playerName={factionCard.name} onClose={() => setFactionCard(null)} />
      )}
    </section>
  );
}

interface FleetCardProps {
  player: Player;
  order: number;
  showOrder: boolean;
  isActive: boolean;
  isSpeaker: boolean;
  isLeader: boolean;
  vpTarget: number;
  onOpenObjectives: () => void;
  onSetActive: () => void;
  onAdjustVP: (amount: number) => void;
  onShowFaction: () => void;
}

function FleetCard({
  player,
  order,
  showOrder,
  isActive,
  isSpeaker,
  isLeader,
  vpTarget,
  onOpenObjectives,
  onSetActive,
  onAdjustVP,
  onShowFaction,
}: FleetCardProps) {
  const fleet = nearestFleetColor(player.color);
  const card = strategyCardFromLabel(player.strategyCard);
  const avg = player.totalTurns > 0 ? player.totalTimeMs / player.totalTurns : 0;

  // Score feedback: pop the number, float a +N / -N, and play a sound.
  const prevVp = useRef(player.victoryPoints);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    const diff = player.victoryPoints - prevVp.current;
    prevVp.current = player.victoryPoints;
    if (diff === 0) return;
    playSfx(diff > 0 ? 'vp-up' : 'vp-down');
    setDelta({ n: diff, key: Date.now() });
    const t = window.setTimeout(() => setDelta(null), 1200);
    return () => window.clearTimeout(t);
  }, [player.victoryPoints]);

  const pips = Math.max(vpTarget, player.victoryPoints);

  return (
    <article
      className={`fleet-card${isActive ? ' is-active' : ''}${player.hasPassed ? ' is-passed' : ''}`}
      style={{ ['--fleet' as string]: fleet.hex }}
      aria-label={`${player.name}${isActive ? ', active' : ''}${player.hasPassed ? ', passed' : ''}`}
    >
      <div className="fleet-card__art">
        <img src={flagshipSprite(player.color)} alt="" className="fleet-card__ship" />
        {showOrder && <span className="fleet-card__order">#{order}</span>}
        <div className="fleet-card__tags">
          {isSpeaker && (
            <span className="tag tag--speaker" title="Speaker">
              ♛ Speaker
            </span>
          )}
          {isLeader && (
            <span className="tag tag--leader" title="Leading on points">
              ★ Lead
            </span>
          )}
        </div>
        {isActive && !player.hasPassed && <span className="fleet-card__active">Active</span>}
        {player.hasPassed && <span className="fleet-card__stamp">Passed</span>}
      </div>

      <div className="fleet-card__body">
        <div className="fleet-card__id">
          <div className="fleet-card__name">{player.name}</div>
          {player.faction && (
            <button type="button" className="fleet-card__faction" onClick={onShowFaction} title="Show faction card">
              {player.faction}
            </button>
          )}
          {card && (
            <span className="sc-chip" style={{ ['--sc' as string]: card.color }} title={`Strategy card: ${card.name}`}>
              <b>{card.number}</b>
              {card.name}
            </span>
          )}
        </div>

        <div className="vp">
          <button type="button" className="vp__btn" onClick={() => onAdjustVP(-1)} aria-label={`Remove a point from ${player.name}`} data-sfx="none" disabled={player.victoryPoints <= 0}>
            −
          </button>
          <div className="vp__score">
            <span className={`vp__num${delta ? ' is-pop' : ''}`} key={player.victoryPoints}>
              {player.victoryPoints}
            </span>
            <span className="vp__of">/ {vpTarget} VP</span>
            {delta && (
              <span key={delta.key} className={`vp__delta ${delta.n > 0 ? 'is-up' : 'is-down'}`}>
                {delta.n > 0 ? `+${delta.n}` : delta.n}
              </span>
            )}
          </div>
          <button type="button" className="vp__btn vp__btn--up" onClick={() => onAdjustVP(1)} aria-label={`Add a point for ${player.name}`} data-sfx="none">
            +
          </button>
        </div>
        <div className="vp-track" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${pips}, 1fr)` }}>
          {Array.from({ length: pips }, (_, i) => (
            <span key={i} className={`vp-track__pip${i < player.victoryPoints ? ' is-on' : ''}`} />
          ))}
        </div>

        <dl className="fleet-card__stats">
          <div>
            <dt>Turns</dt>
            <dd>{player.totalTurns}</dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>{formatTime(player.totalTimeMs)}</dd>
          </div>
          <div>
            <dt>Avg</dt>
            <dd>{formatTime(avg)}</dd>
          </div>
          <div>
            <dt>Obj</dt>
            <dd title="Public / secret objectives">
              {player.publicObjectivesScored}/{player.secretObjectivesScored}
            </dd>
          </div>
        </dl>

        <div className="fleet-card__actions">
          <button type="button" className="ns-button" onClick={onOpenObjectives}>
            Objectives
          </button>
          {!isActive && (
            <button type="button" className="ns-button ns-button--ghost" onClick={onSetActive}>
              Make Active
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
