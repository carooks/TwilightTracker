import { Player } from '../types';
import { allStrategyCardsAssigned } from '../gameLogic';
import { useAudio } from '../hooks/useAudio';
import { StrategyCardReference } from './reference/StrategyCardReference';
import { holdersByCard } from '../lib/strategyHolders';
import { STRATEGY_CARDS as CARD_INFO } from '../data/strategyCards';
import { flagshipSprite } from '../lib/playerColors';

interface StrategyPhasePanelProps {
  players: Player[];
  onUpdateStrategyCard: (playerId: string, card: string) => void;
  onBeginActionPhase: () => void;
  thundersEdge: boolean;
  onToggleThundersEdge: (next: boolean) => void;
}

// Stored values keep the old "1 - Leadership" label format.
const STRATEGY_CARDS = CARD_INFO.map((c) => ({
  value: String(c.number),
  label: `${c.number} - ${c.name}`,
  name: c.name,
  color: c.color,
}));

/** Draft-style strategy pick: each player taps one of the eight cards. */
export function StrategyPhasePanel({
  players,
  onUpdateStrategyCard,
  onBeginActionPhase,
  thundersEdge,
  onToggleThundersEdge,
}: StrategyPhasePanelProps) {
  const canBeginAction = allStrategyCardsAssigned(players);
  const audio = useAudio();

  const holderOf = (value: string) => players.find((p) => p.strategyCard?.split(' ')[0] === value);
  const picked = players.filter((p) => p.strategyCard).length;

  return (
    <section className="ns-panel strategy-draft" aria-label="Strategy phase">
      <div className="strategy-draft__head">
        <div>
          <div className="hud-label">Strategy Phase</div>
          <h2 className="strategy-draft__title">Draft Strategy Cards</h2>
        </div>
        <div className="strategy-draft__count">
          <b>{picked}</b>/{players.length} picked
        </div>
      </div>

      <div className="strategy-draft__rows">
        {players.map((player) => {
          const mine = player.strategyCard?.split(' ')[0];
          return (
            <div key={player.id} className="draft-row" style={{ ['--fleet' as string]: player.color }}>
              <div className="draft-row__who">
                <img src={flagshipSprite(player.color)} alt="" />
                <span>{player.name}</span>
              </div>
              <div className="draft-row__cards" role="radiogroup" aria-label={`${player.name}'s strategy card`}>
                {STRATEGY_CARDS.map((card) => {
                  const holder = holderOf(card.value);
                  const takenByOther = holder && holder.id !== player.id;
                  const selected = mine === card.value;
                  return (
                    <button
                      key={card.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={Boolean(takenByOther)}
                      className={`sc-tile${selected ? ' is-on' : ''}${takenByOther ? ' is-taken' : ''}`}
                      style={{ ['--sc' as string]: card.color }}
                      title={takenByOther ? `${card.name} — taken by ${holder!.name}` : card.name}
                      data-sfx="none"
                      onClick={() => {
                        onUpdateStrategyCard(player.id, selected ? '' : card.label);
                        audio.play(selected ? 'back' : 'strategy-card', { volume: 0.7 });
                      }}
                    >
                      <span className="sc-tile__num">{card.value}</span>
                      <span className="sc-tile__name">{card.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={onBeginActionPhase}
        disabled={!canBeginAction}
        className="ns-button ns-button--primary ns-button--xl strategy-draft__go"
        data-sfx="none"
      >
        Begin Action Phase ▶
      </button>
      {!canBeginAction && <p className="strategy-draft__hint">Every player needs a card. The Action phase starts on its own once they do.</p>}

      <details className="strategy-draft__ref">
        <summary>Strategy card text</summary>
        <div style={{ marginTop: '12px' }}>
          <StrategyCardReference holders={holdersByCard(players)} thundersEdge={thundersEdge} onToggleThundersEdge={onToggleThundersEdge} />
        </div>
      </details>
    </section>
  );
}
