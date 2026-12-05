import { useState } from 'react';
import { FactionPicker } from './factions/FactionPicker';
import { GameSetupForm } from '../types';
import { FLEET_COLORS, flagshipSprite, nearestFleetColor } from '../lib/playerColors';
import { playSfx } from '../lib/sfx';

interface GameSetupProps {
  onStartGame: (setupData: GameSetupForm) => void;
  onBack?: () => void;
}

type FieldErrors = { name: boolean; faction: boolean }[];
type SetupPlayer = { name: string; faction: string; color: string };

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;

/** First box colour not used by anyone else. */
function freeColor(players: SetupPlayer[], skip: number): string {
  const used = new Set(players.filter((_, i) => i !== skip).map((p) => nearestFleetColor(p.color).id));
  return (FLEET_COLORS.find((c) => !used.has(c.id)) ?? FLEET_COLORS[0]).hex;
}

export function GameSetup({ onStartGame, onBack }: GameSetupProps) {
  const [vpTarget, setVpTarget] = useState(10);
  const [players, setPlayers] = useState<SetupPlayer[]>(
    Array.from({ length: 4 }, (_, i) => ({ name: '', faction: '', color: FLEET_COLORS[i].hex }))
  );
  const [errors, setErrors] = useState<FieldErrors>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const playerCount = players.length;

  const handlePlayerCountChange = (count: number) => {
    const next = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, count));
    if (next === playerCount) return;
    playSfx(next > playerCount ? 'confirm' : 'back', 0.7);
    setPlayers((prev) => {
      if (next < prev.length) return prev.slice(0, next);
      const grown = [...prev];
      while (grown.length < next) {
        grown.push({ name: '', faction: '', color: freeColor(grown, -1) });
      }
      return grown;
    });
    setErrors((prev) => prev.slice(0, next));
  };

  const handlePlayerChange = (index: number, field: keyof SetupPlayer, value: string) => {
    setPlayers((prev) => {
      const next = [...prev];
      if (field === 'color') {
        // Colours are unique: picking one that's taken swaps it with that player.
        const wanted = nearestFleetColor(value).id;
        const other = next.findIndex((p, i) => i !== index && nearestFleetColor(p.color).id === wanted);
        if (other !== -1) next[other] = { ...next[other], color: next[index].color };
      }
      next[index] = { ...next[index], [field]: value };
      return next;
    });

    if (field !== 'color' && errors[index]?.[field]) {
      setErrors((prev) => {
        const next = [...prev];
        next[index] = { ...next[index], [field]: false };
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = players.map((p) => ({
      name: p.name.trim() === '',
      faction: p.faction.trim() === '',
    }));
    if (nextErrors.some((row) => row.name || row.faction)) {
      setErrors(nextErrors);
      setErrorMessage('Every commander needs a name and a faction.');
      playSfx('error');
      return;
    }
    setErrors([]);
    setErrorMessage(null);
    playSfx('start');
    onStartGame({ playerCount, players, vpTarget });
  };

  const fieldError = (index: number, field: 'name' | 'faction') => Boolean(errors[index]?.[field]);

  return (
    <div className="setup">
      <div className="setup__top">
        {onBack && (
          <button type="button" className="ns-button ns-button--ghost" onClick={onBack} data-sfx="back">
            ◀ Menu
          </button>
        )}
      </div>

      <header className="setup__header">
        <div className="hud-label">New Game</div>
        <h1 className="setup__title">Muster the Council</h1>
        <p className="setup__subtitle">Choose your commanders, their factions and their fleet colours.</p>
      </header>

      <form onSubmit={handleSubmit} noValidate>
        <div className="setup__settings ns-panel">
          <div className="setup__setting">
            <span className="setup__setting-label" id="players-label">Players</span>
            <div className="stepper" role="group" aria-labelledby="players-label">
              <button
                type="button"
                className="ns-button ns-button--icon"
                onClick={() => handlePlayerCountChange(playerCount - 1)}
                disabled={playerCount <= MIN_PLAYERS}
                aria-label="Fewer players"
                data-sfx="none"
              >
                −
              </button>
              <output className="stepper__value" aria-live="polite">{playerCount}</output>
              <button
                type="button"
                className="ns-button ns-button--icon"
                onClick={() => handlePlayerCountChange(playerCount + 1)}
                disabled={playerCount >= MAX_PLAYERS}
                aria-label="More players"
                data-sfx="none"
              >
                +
              </button>
            </div>
          </div>
          <div className="setup__setting">
            <span className="setup__setting-label">Victory</span>
            <div role="radiogroup" aria-label="Points to win" className="segmented">
              {[
                { value: 10, label: '10 VP', note: 'Standard' },
                { value: 14, label: '14 VP', note: 'Long game' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={vpTarget === opt.value}
                  className={`segmented__opt${vpTarget === opt.value ? ' is-on' : ''}`}
                  onClick={() => setVpTarget(opt.value)}
                >
                  <strong>{opt.label}</strong>
                  <small>{opt.note}</small>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="setup__grid">
          {players.map((player, index) => {
            const fleet = nearestFleetColor(player.color);
            return (
              <section
                key={index}
                className="commander-card"
                style={{ ['--fleet' as string]: fleet.hex, animationDelay: `${index * 50}ms` }}
                aria-label={`Player ${index + 1}`}
              >
                <div className="commander-card__banner">
                  <span className="commander-card__slot">P{index + 1}</span>
                  <img className="commander-card__ship" src={flagshipSprite(player.color)} alt={`${fleet.label} flagship`} key={fleet.id} />
                </div>
                <div className="commander-card__body">
                  <label className="field">
                    <span className="field__label">Commander</span>
                    <input
                      type="text"
                      value={player.name}
                      onChange={(e) => handlePlayerChange(index, 'name', e.target.value)}
                      aria-invalid={fieldError(index, 'name')}
                      className={fieldError(index, 'name') ? 'is-invalid' : ''}
                      placeholder="Enter player name"
                      autoComplete="off"
                      required
                    />
                    {fieldError(index, 'name') && <span className="field__error">Name is required</span>}
                  </label>

                  <div className="field">
                    <span className="field__label">Faction</span>
                    <FactionPicker
                      value={player.faction}
                      onChange={(name) => handlePlayerChange(index, 'faction', name)}
                      taken={players.filter((_, i) => i !== index).map((p) => p.faction)}
                      invalid={fieldError(index, 'faction')}
                      inputStyle={fieldError(index, 'faction') ? { borderColor: 'var(--ns-accent-red)' } : undefined}
                    />
                    {fieldError(index, 'faction') && <span className="field__error">Faction is required</span>}
                  </div>

                  <div className="field">
                    <span className="field__label">Fleet colour · {fleet.label}</span>
                    <div className="swatches" role="radiogroup" aria-label={`Player ${index + 1} colour`}>
                      {FLEET_COLORS.map((c) => {
                        const owner = players.findIndex((p, i) => i !== index && nearestFleetColor(p.color).id === c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="radio"
                            aria-checked={fleet.id === c.id}
                            aria-label={owner === -1 ? c.label : `${c.label} (swap with player ${owner + 1})`}
                            title={owner === -1 ? c.label : `${c.label} — taken by P${owner + 1}, click to swap`}
                            className={`swatch${fleet.id === c.id ? ' is-on' : ''}${owner !== -1 ? ' is-taken' : ''}`}
                            style={{ ['--sw' as string]: c.hex }}
                            onClick={() => handlePlayerChange(index, 'color', c.hex)}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        <div className="setup__launch">
          {errorMessage && (
            <div role="alert" className="setup__error">
              {errorMessage}
            </div>
          )}
          <button type="submit" className="ns-button ns-button--primary ns-button--xl setup__launch-btn" data-sfx="none">
            Launch Game ▶
          </button>
        </div>
      </form>
    </div>
  );
}
