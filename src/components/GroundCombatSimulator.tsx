import { useMemo, useState } from 'react';
import { Player, CombatUnit, CombatStep } from '../types';
import { rollD10 } from '../utils/dice';
import { ManualDiceEntry } from './ManualDiceEntry';
import { BattleCanvas } from './BattleCanvasPixi';

interface GroundCombatSimulatorProps {
  players: Player[];
  currentPlayerId?: string;
  isHost: boolean;
  onSendAction?: (action: any) => void;
}

// TI4 Ground Unit Stats
const GROUND_UNIT_TYPES: Record<string, Omit<CombatUnit, 'damaged'>> = {
  infantry: { type: 'Infantry', attack: 1, combat: 8, sustainDamage: false },
  mech: { type: 'Mech', attack: 1, combat: 6, sustainDamage: true },
};

// Ships that can bombard
const BOMBARDMENT_SHIPS: Record<string, { dice: number; hit: number }> = {
  dreadnought: { dice: 1, hit: 5 },
  warsun: { dice: 3, hit: 3 },
};

const GROUND_COMBAT_STEPS: { step: CombatStep; label: string; description: string }[] = [
  { step: 'setup', label: 'Setup', description: 'Select attacker, defender, and configure forces' },
  { step: 'space-cannon', label: 'Space Cannon Defense', description: 'Defender PDS fires at landing ground forces' },
  { step: 'anti-fighter', label: 'Bombardment', description: 'Dreadnoughts and War Suns bombard defending forces' },
  { step: 'announce-retreat', label: 'Announce Retreat', description: 'Players may announce retreat' },
  { step: 'roll-dice', label: 'Roll Ground Dice', description: 'Infantry and Mechs engage in combat' },
  { step: 'assign-hits', label: 'Assign Hits', description: 'Remove casualties from ground forces' },
  { step: 'retreat', label: 'Retreat', description: 'Retreating forces return to transports' },
  { step: 'complete', label: 'Round Complete', description: 'Check for victory or continue' },
];

function GroundForceBuilder({
  playerName,
  playerColor,
  forces,
  onForcesChange,
  disabled,
}: {
  playerId: string;
  playerName: string;
  playerColor: string;
  forces: Record<string, number>;
  onForcesChange: (forces: Record<string, number>) => void;
  disabled: boolean;
}) {
  return (
    <div className="ns-panel" style={{ padding: '16px', borderColor: playerColor }}>
      <h3 style={{ color: playerColor, marginBottom: '12px', fontSize: '16px', fontWeight: '600' }}>
        {playerName} - Ground Forces
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {Object.entries(GROUND_UNIT_TYPES).map(([key, unit]) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '14px', color: '#b8b8ff' }}>
              {unit.type} ({unit.combat}+)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                className="ns-button"
                onClick={() => onForcesChange({ ...forces, [key]: Math.max(0, (forces[key] || 0) - 1) })}
                disabled={disabled || !forces[key]}
                style={{ padding: '4px 12px', fontSize: '14px' }}
              >
                -
              </button>
              <span style={{ minWidth: '30px', textAlign: 'center', fontSize: '16px', fontWeight: 'bold' }}>
                {forces[key] || 0}
              </span>
              <button
                className="ns-button"
                onClick={() => onForcesChange({ ...forces, [key]: (forces[key] || 0) + 1 })}
                disabled={disabled}
                style={{ padding: '4px 12px', fontSize: '14px' }}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BombardmentBuilder({
  playerName,
  playerColor,
  ships,
  onShipsChange,
  disabled,
}: {
  playerId: string;
  playerName: string;
  playerColor: string;
  ships: Record<string, number>;
  onShipsChange: (ships: Record<string, number>) => void;
  disabled: boolean;
}) {
  return (
    <div className="ns-panel" style={{ padding: '12px', borderColor: playerColor }}>
      <h4 style={{ color: playerColor, marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
        {playerName} - Bombardment Ships (Optional)
      </h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {Object.entries(BOMBARDMENT_SHIPS).map(([key, stats]) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', color: '#b8b8ff' }}>
              {key.charAt(0).toUpperCase() + key.slice(1)} ({stats.dice}d{stats.hit}+)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                className="ns-button"
                onClick={() => onShipsChange({ ...ships, [key]: Math.max(0, (ships[key] || 0) - 1) })}
                disabled={disabled || !ships[key]}
                style={{ padding: '2px 8px', fontSize: '12px' }}
              >
                -
              </button>
              <span style={{ minWidth: '24px', textAlign: 'center', fontSize: '14px', fontWeight: 'bold' }}>
                {ships[key] || 0}
              </span>
              <button
                className="ns-button"
                onClick={() => onShipsChange({ ...ships, [key]: (ships[key] || 0) + 1 })}
                disabled={disabled}
                style={{ padding: '2px 8px', fontSize: '12px' }}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DiceRoller({
  playerName,
  playerColor,
  forces,
  isMyTurn,
  isHost,
  onRollDice,
  rolls,
  disabled,
}: {
  playerId: string;
  playerName: string;
  playerColor: string;
  forces: CombatUnit[];
  currentPlayerId?: string;
  isMyTurn: boolean;
  isHost: boolean;
  onRollDice: (rolls: number[]) => void;
  rolls: number[];
  disabled: boolean;
}) {
  const totalDice = forces.reduce((sum, unit) => sum + unit.attack, 0);
  const canControl = (isMyTurn || isHost) && !disabled;
  const [entryMode, setEntryMode] = useState<'roll' | 'manual'>('roll');
  const [manualValues, setManualValues] = useState<Array<number | null>>([]);
  const [manualError, setManualError] = useState<string | null>(null);

  const hits = rolls.filter((roll, idx) => {
    const unitIndex = forces.findIndex((_, i) => {
      const diceUpToThis = forces.slice(0, i + 1).reduce((s, u) => s + u.attack, 0);
      return idx < diceUpToThis;
    });
    return unitIndex >= 0 && roll <= forces[unitIndex].combat;
  }).length;

  const handleRoll = () => {
    const newRolls = rollD10(totalDice);
    onRollDice(newRolls);
  };

  const handleApplyManual = () => {
    if (manualValues.length !== totalDice || manualValues.some((v) => v == null)) {
      setManualError(`Enter exactly ${totalDice} dice (1-10).`);
      return;
    }
    setManualError(null);
    onRollDice(manualValues.map((v) => v as number));
  };

  return (
    <div className="ns-panel" style={{ padding: '16px', borderColor: playerColor }}>
      <h3 style={{ color: playerColor, marginBottom: '12px', fontSize: '16px', fontWeight: '600' }}>
        {playerName}
      </h3>
      <div style={{ marginBottom: '12px', fontSize: '14px', color: '#b8b8ff' }}>
        {forces.length} units, {totalDice} dice
      </div>

      {!rolls.length ? (
        canControl ? (
          <div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <button
                type="button"
                className={`ns-button${entryMode === 'roll' ? ' ns-button--primary' : ''}`}
                onClick={() => {
                  setEntryMode('roll');
                  setManualError(null);
                }}
                style={{ flex: 1, fontSize: '12px', padding: '8px 10px' }}
              >
                🎲 Roll in App
              </button>
              <button
                type="button"
                className={`ns-button${entryMode === 'manual' ? ' ns-button--primary' : ''}`}
                onClick={() => {
                  setEntryMode('manual');
                  setManualError(null);
                }}
                style={{ flex: 1, fontSize: '12px', padding: '8px 10px' }}
              >
                ⌨️ Enter Rolls
              </button>
            </div>
            {entryMode === 'roll' ? (
              <button onClick={handleRoll} className="ns-button ns-button--primary" style={{ width: '100%' }}>
                🎲 Roll {totalDice} Dice
              </button>
            ) : (
              <div>
                <ManualDiceEntry count={totalDice} values={manualValues} onChange={setManualValues} disabled={!canControl} />
                {manualError && (
                  <div style={{ color: '#f97373', fontSize: '12px', marginBottom: '8px' }}>{manualError}</div>
                )}
                <button type="button" className="ns-button ns-button--primary" onClick={handleApplyManual} style={{ width: '100%' }}>
                  Use Entered Rolls
                </button>
              </div>
            )}
          </div>
        ) : (
          <button onClick={handleRoll} className="ns-button" disabled style={{ width: '100%' }}>
            Waiting...
          </button>
        )
      ) : (
        <div>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
            {rolls.map((roll, idx) => (
              <div
                key={idx}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '4px',
                  background: roll <= (forces[idx]?.combat ?? 8) ? '#4ade80' : '#6b7280',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '12px',
                }}
              >
                {roll}
              </div>
            ))}
          </div>
          <div style={{ color: '#4ade80', fontWeight: 'bold' }}>{hits} Hits!</div>
        </div>
      )}
    </div>
  );
}

export function GroundCombatSimulator({ players, currentPlayerId, isHost }: GroundCombatSimulatorProps) {
  const backgroundVideoUrl = '/Ground%20Combat%20background%20video%20for%20battle.mp4';

  const [selectedAttacker, setSelectedAttacker] = useState('');
  const [selectedDefender, setSelectedDefender] = useState('');
  const [attackerForceCounts, setAttackerForceCounts] = useState<Record<string, number>>({});
  const [defenderForceCounts, setDefenderForceCounts] = useState<Record<string, number>>({});
  const [attackerBombardment, setAttackerBombardment] = useState<Record<string, number>>({});
  const [defenderPdsCount, setDefenderPdsCount] = useState<number>(0);
  const [currentStep, setCurrentStep] = useState<CombatStep>('setup');
  const [currentRound, setCurrentRound] = useState(1);
  const [attackerForces, setAttackerForces] = useState<CombatUnit[]>([]);
  const [defenderForces, setDefenderForces] = useState<CombatUnit[]>([]);
  const [attackerRolls, setAttackerRolls] = useState<number[]>([]);
  const [defenderRolls, setDefenderRolls] = useState<number[]>([]);
  const [bombardmentRolls, setBombardmentRolls] = useState<number[]>([]);
  const [spaceCannonRolls, setSpaceCannonRolls] = useState<number[]>([]);
  const [manualBombardmentValues, setManualBombardmentValues] = useState<Array<number | null>>([]);
  const [manualSpaceCannonValues, setManualSpaceCannonValues] = useState<Array<number | null>>([]);

  const attacker = players.find((p) => p.id === selectedAttacker);
  const defender = players.find((p) => p.id === selectedDefender);

  const buildForces = (counts: Record<string, number>): CombatUnit[] => {
    const forces: CombatUnit[] = [];
    Object.entries(counts).forEach(([unitKey, count]) => {
      const unitType = GROUND_UNIT_TYPES[unitKey];
      if (unitType) {
        for (let i = 0; i < count; i++) {
          forces.push({ ...unitType, damaged: false });
        }
      }
    });
    return forces;
  };

  const startInvasion = () => {
    setAttackerForces(buildForces(attackerForceCounts));
    setDefenderForces(buildForces(defenderForceCounts));
    setCurrentStep('space-cannon');
    setCurrentRound(1);
    setAttackerRolls([]);
    setDefenderRolls([]);
    setBombardmentRolls([]);
    setSpaceCannonRolls([]);
    setManualBombardmentValues([]);
    setManualSpaceCannonValues([]);
  };

  const removeGroundUnits = (forces: CombatUnit[], hits: number): CombatUnit[] => {
    let remainingHits = hits;
    const next = [...forces];

    // Prefer removing Infantry first (and then Mechs), consistent and simple.
    const priority = ['Infantry', 'Mech'];

    const findIndexByType = (type: string) => next.findIndex((u) => u.type === type);

    while (remainingHits > 0 && next.length > 0) {
      let idx = -1;
      for (const t of priority) {
        idx = findIndexByType(t);
        if (idx !== -1) break;
      }
      if (idx === -1) idx = 0;

      const unit = next[idx];
      if (unit.sustainDamage) {
        if (!unit.damaged) {
          next[idx] = { ...unit, damaged: true };
        } else {
          next.splice(idx, 1);
        }
      } else {
        next.splice(idx, 1);
      }

      remainingHits--;
    }
    return next;
  };

  const bombardmentThresholds = useMemo(() => {
    const thresholds: number[] = [];
    (Object.keys(BOMBARDMENT_SHIPS) as Array<keyof typeof BOMBARDMENT_SHIPS>).forEach((shipKey) => {
      const count = attackerBombardment[shipKey] || 0;
      const { dice, hit } = BOMBARDMENT_SHIPS[shipKey];
      for (let i = 0; i < count * dice; i++) thresholds.push(hit);
    });
    return thresholds;
  }, [attackerBombardment]);

  const nextStep = () => {
    const stepIndex = GROUND_COMBAT_STEPS.findIndex((s) => s.step === currentStep);

    if (currentStep === 'complete') {
      const attackerAlive = attackerForces.length > 0;
      const defenderAlive = defenderForces.length > 0;

      if (!attackerAlive || !defenderAlive) {
        return;
      }

      setCurrentRound((prev) => prev + 1);
      setCurrentStep('announce-retreat');
      setAttackerRolls([]);
      setDefenderRolls([]);
      return;
    }

    if (stepIndex < GROUND_COMBAT_STEPS.length - 1) {
      setCurrentStep(GROUND_COMBAT_STEPS[stepIndex + 1].step);

      if (GROUND_COMBAT_STEPS[stepIndex + 1].step === 'roll-dice') {
        setAttackerRolls([]);
        setDefenderRolls([]);
      } else if (GROUND_COMBAT_STEPS[stepIndex + 1].step === 'anti-fighter') {
        setBombardmentRolls([]);
      } else if (GROUND_COMBAT_STEPS[stepIndex + 1].step === 'space-cannon') {
        setSpaceCannonRolls([]);
      }
    }
  };

  const currentStepInfo = GROUND_COMBAT_STEPS.find((s) => s.step === currentStep);

  return (
    <div
      style={{
        position: 'relative',
        padding: '20px',
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    >
      {/* Background video */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        src={backgroundVideoUrl}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.75,
          pointerEvents: 'none',
          zIndex: 0,
          filter: 'saturate(1.05) contrast(1.05)',
        }}
      />

      {/* Subtle readability overlay */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(rgba(5, 8, 20, 0.25), rgba(5, 8, 20, 0.25))',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', zIndex: 2 }}>
      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <h2 style={{ color: '#fbbf24', fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
          🪖 Ground Combat Simulator
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>Planetary Invasion - Round {currentRound}</p>
      </div>

      {/* Progress Bar */}
      {currentStep !== 'setup' && (
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            {GROUND_COMBAT_STEPS.filter((s) => s.step !== 'setup').map((step) => (
              <div
                key={step.step}
                style={{
                  flex: 1,
                  height: '4px',
                  background: currentStep === step.step ? '#fbbf24' : '#334155',
                  marginRight: '4px',
                  borderRadius: '2px',
                }}
              />
            ))}
          </div>
          <div style={{ textAlign: 'center', color: '#fbbf24', fontSize: '12px', fontWeight: '600' }}>
            {currentStepInfo?.label}
          </div>
        </div>
      )}

      {/* Visual battle canvas (same Pixi style as space combat) */}
      {currentStep !== 'setup' && attacker && defender && (
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '18px' }}>
          <BattleCanvas
            combatType="ground"
            attackerFleet={attackerForces}
            defenderFleet={defenderForces}
            attackerColor={attacker.color || '#ff6ec7'}
            defenderColor={defender.color || '#b8b8ff'}
            attackerRolls={attackerRolls}
            defenderRolls={defenderRolls}
            currentStep={currentStep}
          />
        </div>
      )}

      {/* Setup Phase */}
      {currentStep === 'setup' && (
        <div>
          {isHost ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div className="ns-panel" style={{ padding: '16px' }}>
                  <label style={{ display: 'block', color: '#fbbf24', marginBottom: '8px', fontSize: '14px' }}>
                    Attacker (Invading)
                  </label>
                  <select
                    className="ns-select"
                    value={selectedAttacker}
                    onChange={(e) => setSelectedAttacker(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="">Select Player</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.faction})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ns-panel" style={{ padding: '16px' }}>
                  <label style={{ display: 'block', color: '#fbbf24', marginBottom: '8px', fontSize: '14px' }}>
                    Defender (Planet)
                  </label>
                  <select
                    className="ns-select"
                    value={selectedDefender}
                    onChange={(e) => setSelectedDefender(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="">Select Player</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.faction})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedAttacker && selectedDefender && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    <GroundForceBuilder
                      playerId={selectedAttacker}
                      playerName={attacker?.name || 'Attacker'}
                      playerColor={attacker?.color || '#ff6ec7'}
                      forces={attackerForceCounts}
                      onForcesChange={setAttackerForceCounts}
                      disabled={false}
                    />
                    <GroundForceBuilder
                      playerId={selectedDefender}
                      playerName={defender?.name || 'Defender'}
                      playerColor={defender?.color || '#b8b8ff'}
                      forces={defenderForceCounts}
                      onForcesChange={setDefenderForceCounts}
                      disabled={false}
                    />
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <BombardmentBuilder
                      playerId={selectedAttacker}
                      playerName={attacker?.name || 'Attacker'}
                      playerColor={attacker?.color || '#ff6ec7'}
                      ships={attackerBombardment}
                      onShipsChange={setAttackerBombardment}
                      disabled={false}
                    />
                  </div>

                  <div className="ns-panel" style={{ padding: '12px', marginBottom: '16px', borderColor: defender?.color || '#b8b8ff' }}>
                    <h4 style={{ color: defender?.color || '#b8b8ff', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
                      {defender?.name || 'Defender'} - PDS (Space Cannon Defense)
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <div style={{ fontSize: '12px', color: '#b8b8ff' }}>Each PDS: 1 die on 6+</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          className="ns-button"
                          onClick={() => setDefenderPdsCount((v) => Math.max(0, v - 1))}
                          style={{ padding: '2px 8px', fontSize: '12px' }}
                        >
                          -
                        </button>
                        <div style={{ minWidth: '28px', textAlign: 'center', fontWeight: '700' }}>{defenderPdsCount}</div>
                        <button
                          className="ns-button"
                          onClick={() => setDefenderPdsCount((v) => Math.min(10, v + 1))}
                          style={{ padding: '2px 8px', fontSize: '12px' }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button className="ns-button ns-button--primary" onClick={startInvasion}>
                      🪖 Begin Invasion
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
              <p style={{ color: '#94a3b8', fontSize: '14px' }}>Waiting for host to configure invasion...</p>
            </div>
          )}
        </div>
      )}

      {/* Combat Phases */}

      {currentStep === 'space-cannon' && (
        <div style={{ marginTop: '8px', marginBottom: '20px' }}>
          <div className="ns-panel" style={{ padding: '16px', borderColor: defender?.color || '#b8b8ff' }}>
            <h3 style={{ margin: 0, marginBottom: '8px', color: '#fbbf24' }}>Space Cannon Defense</h3>
            <div style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '12px' }}>
              Defender PDS fires before bombardment and ground combat.
            </div>

            {defenderPdsCount <= 0 ? (
              <div style={{ color: '#b8b8ff', fontStyle: 'italic', fontSize: '13px' }}>No PDS configured — skip.</div>
            ) : (
              <>
                {!spaceCannonRolls.length ? (
                  <div>
                    <button
                      className="ns-button ns-button--primary"
                      disabled={!isHost && currentPlayerId !== selectedDefender}
                      onClick={() => setSpaceCannonRolls(rollD10(defenderPdsCount))}
                    >
                      🎲 Roll {defenderPdsCount} Dice
                    </button>

                    {(isHost || currentPlayerId === selectedDefender) && (
                      <div style={{ marginTop: '10px' }}>
                        <ManualDiceEntry
                          count={defenderPdsCount}
                          values={manualSpaceCannonValues}
                          onChange={setManualSpaceCannonValues}
                          disabled={!isHost && currentPlayerId !== selectedDefender}
                          size={30}
                        />
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <button
                            type="button"
                            className="ns-button"
                            disabled={
                              manualSpaceCannonValues.length !== defenderPdsCount ||
                              manualSpaceCannonValues.some((v) => v == null)
                            }
                            onClick={() => {
                              if (
                                manualSpaceCannonValues.length !== defenderPdsCount ||
                                manualSpaceCannonValues.some((v) => v == null)
                              ) {
                                return;
                              }
                              setSpaceCannonRolls(manualSpaceCannonValues.map((v) => v as number));
                            }}
                          >
                            Use
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      {spaceCannonRolls.map((r, idx) => (
                        <div
                          key={idx}
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '6px',
                            background: r <= 6 ? '#4ade80' : '#6b7280',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '13px',
                          }}
                        >
                          {r}
                        </div>
                      ))}
                    </div>

                    {(() => {
                      const hits = spaceCannonRolls.filter((r) => r <= 6).length;
                      return (
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                          <div style={{ color: '#4ade80', fontWeight: 700 }}>{hits} Hit{hits === 1 ? '' : 's'}</div>
                          {isHost && hits > 0 && attackerForces.length > 0 && (
                            <button
                              className="ns-button"
                              style={{ background: '#dc2626' }}
                              onClick={() => setAttackerForces((prev) => removeGroundUnits(prev, hits))}
                            >
                              Apply to Attacker
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {currentStep === 'anti-fighter' && (
        <div style={{ marginTop: '8px', marginBottom: '20px' }}>
          <div className="ns-panel" style={{ padding: '16px', borderColor: attacker?.color || '#ff6ec7' }}>
            <h3 style={{ margin: 0, marginBottom: '8px', color: '#fbbf24' }}>Bombardment</h3>
            <div style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '12px' }}>
              Attacker rolls bombardment dice based on bombardment ships.
            </div>

            {bombardmentThresholds.length === 0 ? (
              <div style={{ color: '#b8b8ff', fontStyle: 'italic', fontSize: '13px' }}>No bombardment ships — skip.</div>
            ) : (
              <>
                {!bombardmentRolls.length ? (
                  <div>
                    <button
                      className="ns-button ns-button--primary"
                      disabled={!isHost && currentPlayerId !== selectedAttacker}
                      onClick={() => setBombardmentRolls(rollD10(bombardmentThresholds.length))}
                    >
                      🎲 Roll {bombardmentThresholds.length} Dice
                    </button>

                    {(isHost || currentPlayerId === selectedAttacker) && (
                      <div style={{ marginTop: '10px' }}>
                        <ManualDiceEntry
                          count={bombardmentThresholds.length}
                          values={manualBombardmentValues}
                          onChange={setManualBombardmentValues}
                          disabled={!isHost && currentPlayerId !== selectedAttacker}
                          size={30}
                        />
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <button
                            type="button"
                            className="ns-button"
                            disabled={
                              manualBombardmentValues.length !== bombardmentThresholds.length ||
                              manualBombardmentValues.some((v) => v == null)
                            }
                            onClick={() => {
                              if (
                                manualBombardmentValues.length !== bombardmentThresholds.length ||
                                manualBombardmentValues.some((v) => v == null)
                              ) {
                                return;
                              }
                              setBombardmentRolls(manualBombardmentValues.map((v) => v as number));
                            }}
                          >
                            Use
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      {bombardmentRolls.map((r, idx) => {
                        const hitOn = bombardmentThresholds[idx] ?? 5;
                        const isHit = r <= hitOn;
                        return (
                          <div
                            key={idx}
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '6px',
                              background: isHit ? '#4ade80' : '#6b7280',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '13px',
                            }}
                            title={`Hit on ${hitOn}+`}
                          >
                            {r}
                          </div>
                        );
                      })}
                    </div>

                    {(() => {
                      const hits = bombardmentRolls.filter((r, idx) => r <= (bombardmentThresholds[idx] ?? 5)).length;
                      return (
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                          <div style={{ color: '#4ade80', fontWeight: 700 }}>{hits} Hit{hits === 1 ? '' : 's'}</div>
                          {isHost && hits > 0 && defenderForces.length > 0 && (
                            <button
                              className="ns-button"
                              style={{ background: '#dc2626' }}
                              onClick={() => setDefenderForces((prev) => removeGroundUnits(prev, hits))}
                            >
                              Apply to Defender
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {currentStep === 'roll-dice' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
          <DiceRoller
            playerId={selectedAttacker}
            playerName={attacker?.name || 'Attacker'}
            playerColor={attacker?.color || '#ff6ec7'}
            forces={attackerForces}
            currentPlayerId={currentPlayerId}
            isMyTurn={currentPlayerId === selectedAttacker}
            isHost={isHost}
            onRollDice={setAttackerRolls}
            rolls={attackerRolls}
            disabled={false}
          />
          <DiceRoller
            playerId={selectedDefender}
            playerName={defender?.name || 'Defender'}
            playerColor={defender?.color || '#b8b8ff'}
            forces={defenderForces}
            currentPlayerId={currentPlayerId}
            isMyTurn={currentPlayerId === selectedDefender}
            isHost={isHost}
            onRollDice={setDefenderRolls}
            rolls={defenderRolls}
            disabled={false}
          />
        </div>
      )}

      {/* Assign Hits Phase */}
      {currentStep === 'assign-hits' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#ff6ec7', marginBottom: '10px' }}>Assign Hits & Remove Casualties</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#ff6ec7', marginBottom: '8px' }}>
                {attacker?.name || 'Attacker'} - Takes {defenderRolls.filter((r) => r <= 8).length} Hits
              </h4>
              <div style={{ fontSize: '14px', color: '#b8b8ff' }}>Forces: {attackerForces.length} units</div>
            </div>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#b8b8ff', marginBottom: '8px' }}>
                {defender?.name || 'Defender'} - Takes {attackerRolls.filter((r) => r <= 8).length} Hits
              </h4>
              <div style={{ fontSize: '14px', color: '#b8b8ff' }}>Forces: {defenderForces.length} units</div>
            </div>
          </div>
          <div
            style={{
              marginTop: '16px',
              padding: '12px',
              background: 'rgba(251, 191, 36, 0.1)',
              borderRadius: '4px',
              fontSize: '14px',
              color: '#fbbf24',
            }}
          >
            ℹ️ Host: Remove casualties manually. Mechs can use sustain damage.
          </div>
        </div>
      )}

      {/* Round Complete Phase */}
      {currentStep === 'complete' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#fbbf24', marginBottom: '10px' }}>Round {currentRound} Complete</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#ff6ec7', marginBottom: '8px' }}>{attacker?.name || 'Attacker'}</h4>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fff' }}>{attackerForces.length} units</div>
            </div>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#b8b8ff', marginBottom: '8px' }}>{defender?.name || 'Defender'}</h4>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fff' }}>{defenderForces.length} units</div>
            </div>
          </div>

          {(() => {
            const attackerAlive = attackerForces.length > 0;
            const defenderAlive = defenderForces.length > 0;

            if (!attackerAlive || !defenderAlive) {
              return (
                <div
                  style={{
                    padding: '20px',
                    background: 'rgba(251, 191, 36, 0.2)',
                    borderRadius: '8px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏆</div>
                  <h3 style={{ color: '#fbbf24', fontSize: '24px', marginBottom: '8px' }}>
                    {!attackerAlive ? `${defender?.name || 'Defender'} Holds the Planet!` : `${attacker?.name || 'Attacker'} Conquers the Planet!`}
                  </h3>
                  <p style={{ color: '#b8b8ff', fontSize: '14px' }}>Invasion Complete</p>
                </div>
              );
            }

            return (
              <div
                style={{ padding: '16px', background: 'rgba(184, 184, 255, 0.1)', borderRadius: '8px', textAlign: 'center' }}
              >
                <p style={{ color: '#b8b8ff', fontSize: '14px' }}>
                  Both forces remain - click Next Step to begin Round {currentRound + 1}
                </p>
              </div>
            );
          })()}
        </div>
      )}

      {/* Other Combat Steps */}
      {currentStep !== 'setup' &&
        currentStep !== 'roll-dice' &&
        currentStep !== 'assign-hits' &&
        currentStep !== 'complete' && (
          <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>
              {currentStep === 'announce-retreat' ? '🏃' : currentStep === 'retreat' ? '⬅️' : currentStep === 'space-cannon' ? '🛸' : '💣'}
            </div>
            <h3 style={{ color: '#fbbf24', fontSize: '18px', marginBottom: '8px' }}>{currentStepInfo?.label}</h3>
            <p style={{ color: '#94a3b8', fontSize: '14px' }}>{currentStepInfo?.description}</p>
          </div>
        )}

      {/* Host Controls */}
      {isHost && currentStep !== 'setup' && (
        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
          <button
            onClick={nextStep}
            className="ns-button"
            disabled={
              currentStep === 'complete' &&
              (attackerForces.length === 0 || defenderForces.length === 0)
            }
          >
            {currentStep === 'complete' && attackerForces.length > 0 && defenderForces.length > 0
              ? `Start Round ${currentRound + 1}`
              : 'Next Step'}
          </button>
          <button
            onClick={() => {
              setCurrentStep('setup');
              setCurrentRound(1);
              setAttackerRolls([]);
              setDefenderRolls([]);
              setBombardmentRolls([]);
              setSpaceCannonRolls([]);
              setDefenderPdsCount(0);
            }}
            className="ns-button"
            style={{ background: '#dc2626' }}
          >
            Reset Invasion
          </button>
        </div>
      )}

      </div>
    </div>
  );
}
