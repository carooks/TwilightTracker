import { useState, useEffect, useCallback } from 'react';
import { Player, CombatUnit, CombatStep } from '../types';
import { BattleCanvas } from './BattleCanvas';
import { CasualtyAssignment } from './CasualtyAssignment';
import { useBattleSync } from '../hooks/useBattleSync';
import { useAudio } from '../hooks/useAudio';

interface MultiplayerBattleSimulatorProps {
  players: Player[];
  currentPlayerId?: string;
  isHost: boolean;
  roomId?: string;
}

// TI4 Unit Stats
const UNIT_TYPES: Record<string, Omit<CombatUnit, 'damaged'>> = {
  fighter: { type: 'Fighter', attack: 1, combat: 9, sustainDamage: false },
  destroyer: { type: 'Destroyer', attack: 1, combat: 9, sustainDamage: false, afb: { dice: 2, hit: 9 } },
  cruiser: { type: 'Cruiser', attack: 1, combat: 7, sustainDamage: false },
  carrier: { type: 'Carrier', attack: 1, combat: 9, sustainDamage: false },
  dreadnought: { type: 'Dreadnought', attack: 1, combat: 5, sustainDamage: true },
  warsun: { type: 'War Sun', attack: 3, combat: 3, sustainDamage: true },
  flagship: { type: 'Flagship', attack: 2, combat: 7, sustainDamage: true },
  pds: { type: 'PDS', attack: 0, combat: 0, sustainDamage: false, spaceCannon: { dice: 1, hit: 6 } },
};

const COMBAT_STEPS: { step: CombatStep; label: string; description: string }[] = [
  { step: 'setup', label: 'Setup', description: 'Select players and configure fleets' },
  { step: 'anti-fighter', label: 'Anti-Fighter Barrage', description: 'Destroyers roll against fighters before combat begins' },
  { step: 'space-cannon', label: 'Space Cannon Defense', description: 'PDS units fire at approaching fleet' },
  { step: 'announce-retreat', label: 'Announce Retreat', description: 'Players may announce they will retreat' },
  { step: 'roll-dice', label: 'Roll Combat Dice', description: 'Each player rolls dice for their units' },
  { step: 'assign-hits', label: 'Assign Hits', description: 'Assign hits to units and remove casualties' },
  { step: 'retreat', label: 'Retreat', description: 'Retreating player moves units to adjacent system' },
  { step: 'complete', label: 'Round Complete', description: 'Check for victory or continue to next round' },
];

function FleetBuilder({
  playerName,
  playerColor,
  fleet,
  onFleetChange,
  disabled,
}: {
  playerId: string;
  playerName: string;
  playerColor: string;
  fleet: Record<string, number>;
  onFleetChange: (fleet: Record<string, number>) => void;
  disabled: boolean;
}) {
  return (
    <div className="ns-panel" style={{ padding: '16px', borderColor: playerColor }}>
      <h3 style={{ color: playerColor, marginBottom: '12px', fontSize: '16px', fontWeight: '600' }}>
        {playerName}'s Fleet
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        {Object.entries(UNIT_TYPES).map(([key, unit]) => (
          <label
            key={key}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#e2e8f0',
              fontSize: '14px',
            }}
          >
            <span>{unit.type}</span>
            <input
              type="number"
              min="0"
              max="20"
              className="ns-input"
              style={{ width: '60px', padding: '4px 8px' }}
              value={fleet[key] || 0}
              disabled={disabled}
              onChange={(e) =>
                onFleetChange({ ...fleet, [key]: Math.max(0, Math.min(20, Number(e.target.value))) })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function DiceRoller({
  playerId,
  playerName,
  playerColor,
  fleet,
  currentPlayerId,
  isMyTurn,
  onRollDice,
  rolls,
  disabled,
}: {
  playerId: string;
  playerName: string;
  playerColor: string;
  fleet: CombatUnit[];
  currentPlayerId?: string;
  isMyTurn: boolean;
  onRollDice: (rolls: number[]) => void;
  rolls: number[];
  disabled: boolean;
}) {
  const totalDice = fleet.reduce((sum, unit) => sum + unit.attack, 0);
  const canRoll = isMyTurn && currentPlayerId === playerId && !disabled;

  const handleRoll = () => {
    const newRolls = Array.from({ length: totalDice }, () => Math.floor(Math.random() * 10) + 1);
    onRollDice(newRolls);
    // Audio is played by parent component
  };

  const hits = rolls.filter((roll, idx) => {
    const unitIndex = fleet.findIndex((_, i) => {
      const diceUpToThis = fleet.slice(0, i + 1).reduce((s, u) => s + u.attack, 0);
      return idx < diceUpToThis;
    });
    return unitIndex >= 0 && roll <= fleet[unitIndex].combat;
  }).length;

  return (
    <div
      className="ns-panel"
      style={{
        padding: '16px',
        borderColor: playerColor,
        backgroundColor: canRoll ? 'rgba(251, 191, 36, 0.05)' : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h3 style={{ color: playerColor, fontSize: '16px', fontWeight: '600', margin: 0 }}>{playerName}</h3>
        <div style={{ color: '#94a3b8', fontSize: '14px' }}>{totalDice} dice</div>
      </div>

      {canRoll && (
        <button
          className="ns-button ns-button--primary"
          onClick={handleRoll}
          style={{ width: '100%', marginBottom: '12px' }}
        >
          🎲 Roll {totalDice} Dice
        </button>
      )}

      {rolls.length > 0 && (
        <div>
          <div style={{ color: '#fbbf24', fontSize: '14px', marginBottom: '8px', fontWeight: '600' }}>
            Rolls: {hits} hits
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {rolls.map((roll, idx) => {
              const unitIndex = fleet.findIndex((_, i) => {
                const diceUpToThis = fleet.slice(0, i + 1).reduce((s, u) => s + u.attack, 0);
                return idx < diceUpToThis;
              });
              const isHit = unitIndex >= 0 && roll <= fleet[unitIndex].combat;
              return (
                <div
                  key={idx}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '4px',
                    backgroundColor: isHit ? '#10b981' : '#374151',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: '600',
                  }}
                >
                  {roll}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!canRoll && rolls.length === 0 && (
        <div style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '12px' }}>
          {isMyTurn ? 'Waiting for dice roll...' : 'Waiting for opponent...'}
        </div>
      )}
    </div>
  );
}

export function MultiplayerBattleSimulator({
  players,
  currentPlayerId,
  isHost,
  roomId,
}: MultiplayerBattleSimulatorProps) {
  const [selectedAttacker, setSelectedAttacker] = useState<string>('');
  const [selectedDefender, setSelectedDefender] = useState<string>('');
  const [attackerFleetCounts, setAttackerFleetCounts] = useState<Record<string, number>>({});
  const [defenderFleetCounts, setDefenderFleetCounts] = useState<Record<string, number>>({});
  const [currentStep, setCurrentStep] = useState<CombatStep>('setup');
  const [currentRound, setCurrentRound] = useState(1);
  const [attackerRolls, setAttackerRolls] = useState<number[]>([]);
  const [defenderRolls, setDefenderRolls] = useState<number[]>([]);
  const [attackerFleet, setAttackerFleet] = useState<CombatUnit[]>([]);
  const [defenderFleet, setDefenderFleet] = useState<CombatUnit[]>([]);
  const [afbRolls, setAfbRolls] = useState<{ attacker: number[]; defender: number[] }>({ attacker: [], defender: [] });
  const [spaceCannonRolls, setSpaceCannonRolls] = useState<{ attacker: number[]; defender: number[] }>({ attacker: [], defender: [] });
  const [attackerRetreating, setAttackerRetreating] = useState(false);
  const [defenderRetreating, setDefenderRetreating] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(false);

  const attacker = players.find((p) => p.id === selectedAttacker);
  const defender = players.find((p) => p.id === selectedDefender);
  const audio = useAudio();

  // Battle sync hook
  const handleBattleUpdate = useCallback((state: any) => {
    console.log('[Battle] Received remote update', state);
    // Only update if we're not the host (host is source of truth)
    if (!isHost) {
      setSelectedAttacker(state.attackerId);
      setSelectedDefender(state.defenderId);
      setAttackerFleet(state.attackerFleet);
      setDefenderFleet(state.defenderFleet);
      setCurrentStep(state.currentStep);
      setCurrentRound(state.currentRound);
      setAttackerRolls(state.attackerRolls);
      setDefenderRolls(state.defenderRolls);
      setAfbRolls(state.afbRolls);
      setSpaceCannonRolls(state.spaceCannonRolls);
      setAttackerRetreating(state.attackerRetreating);
      setDefenderRetreating(state.defenderRetreating);
    }
  }, [isHost]);

  const { syncBattle, loadBattle, clearBattle } = useBattleSync({
    roomId: roomId || null,
    onBattleUpdate: handleBattleUpdate,
    enabled: syncEnabled && currentStep !== 'setup',
  });

  // Load existing battle on mount
  useEffect(() => {
    if (roomId && syncEnabled) {
      loadBattle().then((state) => {
        if (state && !isHost) {
          handleBattleUpdate(state);
        }
      });
    }
  }, [roomId, syncEnabled, loadBattle, handleBattleUpdate, isHost]);

  // Sync state changes (only host broadcasts)
  useEffect(() => {
    if (isHost && syncEnabled && currentStep !== 'setup') {
      const state = {
        attackerId: selectedAttacker,
        defenderId: selectedDefender,
        attackerFleet,
        defenderFleet,
        currentStep,
        currentRound,
        attackerRolls,
        defenderRolls,
        afbRolls,
        spaceCannonRolls,
        attackerRetreating,
        defenderRetreating,
      };
      syncBattle(state);
    }
  }, [
    isHost,
    syncEnabled,
    selectedAttacker,
    selectedDefender,
    attackerFleet,
    defenderFleet,
    currentStep,
    currentRound,
    attackerRolls,
    defenderRolls,
    afbRolls,
    spaceCannonRolls,
    attackerRetreating,
    defenderRetreating,
    syncBattle,
  ]);

  const buildFleet = (counts: Record<string, number>): CombatUnit[] => {
    const fleet: CombatUnit[] = [];
    Object.entries(counts).forEach(([key, count]) => {
      const unitTemplate = UNIT_TYPES[key];
      if (unitTemplate) {
        for (let i = 0; i < count; i++) {
          fleet.push({ ...unitTemplate, damaged: false });
        }
      }
    });
    return fleet;
  };

  const startBattle = () => {
    setAttackerFleet(buildFleet(attackerFleetCounts));
    setDefenderFleet(buildFleet(defenderFleetCounts));
    setCurrentStep('anti-fighter');
    setCurrentRound(1);
    setAttackerRolls([]);
    setDefenderRolls([]);
    setAfbRolls({ attacker: [], defender: [] });
    setSpaceCannonRolls({ attacker: [], defender: [] });
    setAttackerRetreating(false);
    setDefenderRetreating(false);
    setSyncEnabled(true); // Enable sync when battle starts
  };

  const resetBattle = () => {
    setCurrentStep('setup');
    setCurrentRound(1);
    setAttackerRolls([]);
    setDefenderRolls([]);
    setAttackerFleet([]);
    setDefenderFleet([]);
    setAfbRolls({ attacker: [], defender: [] });
    setSpaceCannonRolls({ attacker: [], defender: [] });
    setAttackerRetreating(false);
    setDefenderRetreating(false);
    setSyncEnabled(false);
    clearBattle(); // Clear from database
  };

  const nextStep = () => {
    const stepIndex = COMBAT_STEPS.findIndex((s) => s.step === currentStep);
    
    // Handle retreat execution
    if (currentStep === 'retreat') {
      if (attackerRetreating) {
        setAttackerFleet([]);
      }
      if (defenderRetreating) {
        setDefenderFleet([]);
      }
      // Move to complete after retreat
      setCurrentStep('complete');
      return;
    }
    
    // Check if battle is over or if we should start a new round
    if (currentStep === 'complete') {
      // Check if either fleet is eliminated or retreated
      const attackerAlive = attackerFleet.filter(u => u.attack > 0).length > 0;
      const defenderAlive = defenderFleet.filter(u => u.attack > 0).length > 0;
      
      if (!attackerAlive || !defenderAlive) {
        // Battle is truly over
        return;
      }
      
      // Start new round - go back to announce retreat
      setCurrentRound(prev => prev + 1);
      setCurrentStep('announce-retreat');
      setAttackerRolls([]);
      setDefenderRolls([]);
      setAttackerRetreating(false);
      setDefenderRetreating(false);
      return;
    }
    
    // Skip retreat step if nobody is retreating
    if (currentStep === 'announce-retreat' && !attackerRetreating && !defenderRetreating) {
      setCurrentStep('roll-dice');
      return;
    }
    
    if (stepIndex < COMBAT_STEPS.length - 1) {
      setCurrentStep(COMBAT_STEPS[stepIndex + 1].step);
      
      // Clear rolls when moving to new phases
      if (COMBAT_STEPS[stepIndex + 1].step === 'roll-dice') {
        setAttackerRolls([]);
        setDefenderRolls([]);
      } else if (COMBAT_STEPS[stepIndex + 1].step === 'anti-fighter') {
        setAfbRolls({ attacker: [], defender: [] });
      } else if (COMBAT_STEPS[stepIndex + 1].step === 'space-cannon') {
        setSpaceCannonRolls({ attacker: [], defender: [] });
      }
    }
  };

  const currentStepInfo = COMBAT_STEPS.find((s) => s.step === currentStep);

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <h2
          style={{
            color: '#fbbf24',
            fontSize: '24px',
            marginBottom: '8px',
            textShadow: '0 0 10px rgba(251, 191, 36, 0.3)',
          }}
        >
          ⚔️ Multiplayer Battle Simulator
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>
          Real-time combat with TI4 rules • Players roll on their devices
        </p>
      </div>

      {/* Combat Step Progress */}
      {currentStep !== 'setup' && (
        <div className="ns-panel" style={{ padding: '16px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ color: '#fbbf24', fontSize: '16px', fontWeight: '600' }}>
                Round {currentRound}: {currentStepInfo?.label}
              </div>
              <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                {currentStepInfo?.description}
              </div>
            </div>
            {isHost && (
              <button className="ns-button ns-button--primary" onClick={nextStep}>
                Next Step →
              </button>
            )}
          </div>

          {/* Step Progress Bar */}
          <div style={{ display: 'flex', gap: '4px', marginTop: '12px' }}>
            {COMBAT_STEPS.filter((s) => s.step !== 'setup').map((step, idx) => (
              <div
                key={step.step}
                style={{
                  flex: 1,
                  height: '4px',
                  borderRadius: '2px',
                  backgroundColor:
                    COMBAT_STEPS.findIndex((s) => s.step === currentStep) > idx
                      ? '#10b981'
                      : COMBAT_STEPS.findIndex((s) => s.step === currentStep) === idx
                      ? '#fbbf24'
                      : '#374151',
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Setup Phase */}
      {currentStep === 'setup' && (
        <div>
          {isHost && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div className="ns-panel" style={{ padding: '16px' }}>
                  <label style={{ display: 'block', color: '#fbbf24', marginBottom: '8px', fontSize: '14px' }}>
                    Attacker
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
                  <label style={{ display: 'block', color: '#22d3ee', marginBottom: '8px', fontSize: '14px' }}>
                    Defender
                  </label>
                  <select
                    className="ns-select"
                    value={selectedDefender}
                    onChange={(e) => setSelectedDefender(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="">Select Player</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.id === selectedAttacker}>
                        {p.name} ({p.faction})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedAttacker && selectedDefender && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                    <FleetBuilder
                      playerId={selectedAttacker}
                      playerName={attacker?.name || 'Attacker'}
                      playerColor={attacker?.color || '#ec4899'}
                      fleet={attackerFleetCounts}
                      onFleetChange={setAttackerFleetCounts}
                      disabled={false}
                    />
                    <FleetBuilder
                      playerId={selectedDefender}
                      playerName={defender?.name || 'Defender'}
                      playerColor={defender?.color || '#22d3ee'}
                      fleet={defenderFleetCounts}
                      onFleetChange={setDefenderFleetCounts}
                      disabled={false}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button className="ns-button ns-button--primary" onClick={startBattle}>
                      ⚔️ Start Battle
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {!isHost && (
            <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
              <p style={{ color: '#94a3b8', fontSize: '14px' }}>
                Waiting for host to configure battle...
              </p>
            </div>
          )}
        </div>
      )}

      {/* Battle Visualizer - Shows after battle starts */}
      {currentStep !== 'setup' && (
        <div style={{ marginTop: '20px', marginBottom: '20px' }}>
          <BattleCanvas
            attackerFleet={attackerFleet}
            defenderFleet={defenderFleet}
            attackerColor={attacker?.color || '#ff6ec7'}
            defenderColor={defender?.color || '#b8b8ff'}
            attackerRolls={attackerRolls}
            defenderRolls={defenderRolls}
            currentStep={currentStep}
            attackerRetreating={attackerRetreating}
            defenderRetreating={defenderRetreating}
          />
        </div>
      )}

      {/* Combat Phases */}
      
      {/* AFB Phase */}
      {currentStep === 'anti-fighter' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#ff6ec7', marginBottom: '10px' }}>Anti-Fighter Barrage Phase</h3>
          <p style={{ fontSize: '14px', color: '#b8b8ff', marginBottom: '15px' }}>
            Destroyers fire at enemy fighters before main combat begins
          </p>

          {/* Attacker AFB */}
          {(() => {
            const destroyers = attackerFleet.filter((u) => u.afb);
            const totalDice = destroyers.reduce((sum, d) => sum + (d.afb?.dice || 0), 0);
            if (totalDice > 0) {
              const isAttackerTurn = !afbRolls.attacker.length;
              const isMyTurn = isAttackerTurn && currentPlayerId === selectedAttacker;
              const hits = afbRolls.attacker.filter((r) => r <= 9).length;

              return (
                <div style={{ marginBottom: '15px', padding: '10px', background: 'rgba(255, 110, 199, 0.1)', borderRadius: '4px' }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
                    {players.find((p) => p.id === selectedAttacker)?.name || 'Attacker'} - {destroyers.length} Destroyer{destroyers.length !== 1 ? 's' : ''} ({totalDice} dice)
                  </div>
                  {!afbRolls.attacker.length ? (
                    isHost || isMyTurn ? (
                      <button
                        onClick={() => {
                          const rolls = Array.from({ length: totalDice }, () => Math.ceil(Math.random() * 10));
                          setAfbRolls((prev) => ({ ...prev, attacker: rolls }));
                          audio.play('dice-roll', { volume: 0.5 });
                        }}
                        className="ns-button"
                        style={{ marginTop: '5px' }}
                      >
                        {isMyTurn ? '🎲 Roll AFB Dice' : '🎲 Roll for Attacker'}
                      </button>
                    ) : (
                      <div style={{ fontSize: '14px', color: '#b8b8ff' }}>Waiting for attacker to roll...</div>
                    )
                  ) : (
                    <div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
                        {afbRolls.attacker.map((roll, idx) => (
                          <div
                            key={idx}
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '4px',
                              background: roll <= 9 ? '#4ade80' : '#6b7280',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold',
                              fontSize: '14px',
                            }}
                          >
                            {roll}
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '5px', color: '#4ade80', fontWeight: 'bold' }}>
                        {hits} Hit{hits !== 1 ? 's' : ''} on Fighters!
                      </div>
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })()}

          {/* Defender AFB */}
          {(() => {
            const destroyers = defenderFleet.filter((u) => u.afb);
            const totalDice = destroyers.reduce((sum, d) => sum + (d.afb?.dice || 0), 0);
            if (totalDice > 0) {
              const isDefenderTurn = afbRolls.attacker.length > 0 && !afbRolls.defender.length;
              const isMyTurn = isDefenderTurn && currentPlayerId === selectedDefender;
              const hits = afbRolls.defender.filter((r) => r <= 9).length;

              return (
                <div style={{ marginBottom: '15px', padding: '10px', background: 'rgba(184, 184, 255, 0.1)', borderRadius: '4px' }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
                    {players.find((p) => p.id === selectedDefender)?.name || 'Defender'} - {destroyers.length} Destroyer{destroyers.length !== 1 ? 's' : ''} ({totalDice} dice)
                  </div>
                  {!afbRolls.defender.length ? (
                    isHost || isMyTurn ? (
                      <button
                        onClick={() => {
                          const rolls = Array.from({ length: totalDice }, () => Math.ceil(Math.random() * 10));
                          setAfbRolls((prev) => ({ ...prev, defender: rolls }));
                          audio.play('dice-roll', { volume: 0.5 });
                        }}
                        className="ns-button"
                        style={{ marginTop: '5px' }}
                        disabled={!afbRolls.attacker.length}
                      >
                        {isMyTurn ? '🎲 Roll AFB Dice' : '🎲 Roll for Defender'}
                      </button>
                    ) : (
                      <div style={{ fontSize: '14px', color: '#b8b8ff' }}>Waiting for defender to roll...</div>
                    )
                  ) : (
                    <div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
                        {afbRolls.defender.map((roll, idx) => (
                          <div
                            key={idx}
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '4px',
                              background: roll <= 9 ? '#4ade80' : '#6b7280',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold',
                              fontSize: '14px',
                            }}
                          >
                            {roll}
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '5px', color: '#4ade80', fontWeight: 'bold' }}>
                        {hits} Hit{hits !== 1 ? 's' : ''} on Fighters!
                      </div>
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })()}

          {/* Info if no destroyers */}
          {attackerFleet.filter((u) => u.afb).length === 0 && defenderFleet.filter((u) => u.afb).length === 0 && (
            <div style={{ fontSize: '14px', color: '#b8b8ff', fontStyle: 'italic' }}>
              No destroyers present - skip to next phase
            </div>
          )}

          {/* AFB Casualty Removal */}
          {afbRolls.attacker.length > 0 && afbRolls.defender.length > 0 && (
            <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(220, 38, 38, 0.1)', borderRadius: '4px' }}>
              <div style={{ fontSize: '14px', color: '#fbbf24', marginBottom: '8px', fontWeight: 'bold' }}>
                ⚠️ Remove Casualties:
              </div>
              <div style={{ fontSize: '13px', color: '#b8b8ff' }}>
                Attacker: Remove {Math.min(afbRolls.defender.filter(r => r <= 9).length, defenderFleet.filter(u => u.type === 'Fighter').length)} fighters
              </div>
              <div style={{ fontSize: '13px', color: '#b8b8ff' }}>
                Defender: Remove {Math.min(afbRolls.attacker.filter(r => r <= 9).length, attackerFleet.filter(u => u.type === 'Fighter').length)} fighters
              </div>
              <button
                onClick={() => {
                  const attackerHits = afbRolls.defender.filter(r => r <= 9).length;
                  const defenderHits = afbRolls.attacker.filter(r => r <= 9).length;
                  
                  // Remove fighters from attacker fleet
                  let removed = 0;
                  const newAttackerFleet = attackerFleet.filter(u => {
                    if (u.type === 'Fighter' && removed < defenderHits) {
                      removed++;
                      return false;
                    }
                    return true;
                  });
                  
                  // Remove fighters from defender fleet
                  removed = 0;
                  const newDefenderFleet = defenderFleet.filter(u => {
                    if (u.type === 'Fighter' && removed < attackerHits) {
                      removed++;
                      return false;
                    }
                    return true;
                  });
                  
                  setAttackerFleet(newAttackerFleet);
                  setDefenderFleet(newDefenderFleet);
                }}
                className="ns-button"
                style={{ marginTop: '8px', background: '#dc2626' }}
              >
                Apply AFB Casualties
              </button>
            </div>
          )}
        </div>
      )}

      {/* Space Cannon Phase */}
      {currentStep === 'space-cannon' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#ff6ec7', marginBottom: '10px' }}>Space Cannon Defense Phase</h3>
          <p style={{ fontSize: '14px', color: '#b8b8ff', marginBottom: '15px' }}>
            Defender's PDS units fire at approaching fleet
          </p>

          {/* Defender Space Cannon (only defender can have SPC in TI4) */}
          {(() => {
            const spcUnits = defenderFleet.filter((u) => u.spaceCannon);
            const totalDice = spcUnits.reduce((sum, u) => sum + (u.spaceCannon?.dice || 0), 0);
            if (totalDice > 0) {
              const isMyTurn = currentPlayerId === selectedDefender;
              const hits = spaceCannonRolls.defender.filter((r) => r <= (spcUnits[0]?.spaceCannon?.hit || 6)).length;

              return (
                <div style={{ marginBottom: '15px', padding: '10px', background: 'rgba(184, 184, 255, 0.1)', borderRadius: '4px' }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
                    {players.find((p) => p.id === selectedDefender)?.name || 'Defender'} - {spcUnits.length} PDS Unit{spcUnits.length !== 1 ? 's' : ''} ({totalDice} dice)
                  </div>
                  {!spaceCannonRolls.defender.length ? (
                    isHost || isMyTurn ? (
                      <button
                        onClick={() => {
                          const rolls = Array.from({ length: totalDice }, () => Math.ceil(Math.random() * 10));
                          setSpaceCannonRolls((prev) => ({ ...prev, defender: rolls }));
                          audio.play('dice-roll', { volume: 0.5 });
                        }}
                        className="ns-button"
                        style={{ marginTop: '5px' }}
                      >
                        {isMyTurn ? '🎲 Roll Space Cannon' : '🎲 Roll for Defender'}
                      </button>
                    ) : (
                      <div style={{ fontSize: '14px', color: '#b8b8ff' }}>Waiting for defender to roll...</div>
                    )
                  ) : (
                    <div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
                        {spaceCannonRolls.defender.map((roll, idx) => (
                          <div
                            key={idx}
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '4px',
                              background: roll <= (spcUnits[0]?.spaceCannon?.hit || 6) ? '#4ade80' : '#6b7280',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold',
                              fontSize: '14px',
                            }}
                          >
                            {roll}
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '5px', color: '#4ade80', fontWeight: 'bold' }}>
                        {hits} Hit{hits !== 1 ? 's' : ''} on Attacking Fleet!
                      </div>
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div style={{ fontSize: '14px', color: '#b8b8ff', fontStyle: 'italic' }}>
                No PDS units present - skip to next phase
              </div>
            );
          })()}

          {/* Space Cannon Casualty Removal */}
          {spaceCannonRolls.defender.length > 0 && (
            <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(220, 38, 38, 0.1)', borderRadius: '4px' }}>
              <div style={{ fontSize: '14px', color: '#fbbf24', marginBottom: '8px', fontWeight: 'bold' }}>
                ⚠️ Remove Casualties:
              </div>
              <div style={{ fontSize: '13px', color: '#b8b8ff' }}>
                Attacker: Remove {Math.min(spaceCannonRolls.defender.filter(r => r <= 6).length, attackerFleet.filter(u => u.attack > 0).length)} units (your choice)
              </div>
              <button
                onClick={() => {
                  const hits = spaceCannonRolls.defender.filter(r => r <= 6).length;
                  
                  // Remove units from attacker fleet (non-sustain first)
                  let removed = 0;
                  const newAttackerFleet = attackerFleet.filter(u => {
                    if (removed < hits && !u.sustainDamage && u.attack > 0) {
                      removed++;
                      return false;
                    }
                    return true;
                  });
                  
                  // If still need to remove more, remove sustain damage units
                  if (removed < hits) {
                    const finalFleet = newAttackerFleet.filter(u => {
                      if (removed < hits && u.attack > 0) {
                        removed++;
                        return false;
                      }
                      return true;
                    });
                    setAttackerFleet(finalFleet);
                  } else {
                    setAttackerFleet(newAttackerFleet);
                  }
                  if (hits > 0) {
                    audio.play('explosion', { volume: 0.6 });
                  }
                }}
                className="ns-button"
                style={{ marginTop: '8px', background: '#dc2626' }}
              >
                Apply Space Cannon Casualties
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Combat Phase */}
      {currentStep === 'roll-dice' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <DiceRoller
              playerId={selectedAttacker}
              playerName={attacker?.name || 'Attacker'}
              playerColor={attacker?.color || '#ec4899'}
              fleet={attackerFleet}
              currentPlayerId={currentPlayerId}
              isMyTurn={currentPlayerId === selectedAttacker}
              onRollDice={setAttackerRolls}
              rolls={attackerRolls}
              disabled={false}
            />
            <DiceRoller
              playerId={selectedDefender}
              playerName={defender?.name || 'Defender'}
              playerColor={defender?.color || '#22d3ee'}
              fleet={defenderFleet}
              currentPlayerId={currentPlayerId}
              isMyTurn={currentPlayerId === selectedDefender}
              onRollDice={setDefenderRolls}
              rolls={defenderRolls}
              disabled={false}
            />
          </div>
        </div>
      )}

      {/* Assign Hits Phase */}
      {currentStep === 'assign-hits' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#ff6ec7', marginBottom: '10px' }}>Assign Hits & Remove Casualties</h3>
          <p style={{ fontSize: '14px', color: '#b8b8ff', marginBottom: '15px' }}>
            Click on units to assign hits. Sustain damage units take 2 hits to destroy.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Attacker Takes Hits */}
            <CasualtyAssignment
              playerName={attacker?.name || 'Attacker'}
              playerColor={attacker?.color || '#ff6ec7'}
              fleet={attackerFleet}
              hitsToAssign={defenderRolls.filter(r => r <= 7).length}
              onAssignCasualties={(updatedFleet) => {
                setAttackerFleet(updatedFleet);
              }}
              disabled={!isHost}
            />

            {/* Defender Takes Hits */}
            <CasualtyAssignment
              playerName={defender?.name || 'Defender'}
              playerColor={defender?.color || '#b8b8ff'}
              fleet={defenderFleet}
              hitsToAssign={attackerRolls.filter(r => r <= 7).length}
              onAssignCasualties={(updatedFleet) => {
                setDefenderFleet(updatedFleet);
              }}
              disabled={!isHost}
            />
          </div>

          {isHost && (
            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <button
                onClick={nextStep}
                style={{
                  padding: '12px 32px',
                  fontSize: '16px',
                  fontWeight: '600',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                }}
              >
                Continue to Next Step →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Round Complete Phase */}
      {currentStep === 'complete' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#fbbf24', marginBottom: '10px' }}>Round {currentRound} Complete</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#ff6ec7', marginBottom: '8px' }}>
                {players.find(p => p.id === selectedAttacker)?.name || 'Attacker'}
              </h4>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fff' }}>
                {attackerFleet.filter(u => u.attack > 0).length} ships
              </div>
            </div>
            <div className="ns-panel" style={{ padding: '16px' }}>
              <h4 style={{ color: '#b8b8ff', marginBottom: '8px' }}>
                {players.find(p => p.id === selectedDefender)?.name || 'Defender'}
              </h4>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fff' }}>
                {defenderFleet.filter(u => u.attack > 0).length} ships
              </div>
            </div>
          </div>

          {(() => {
            const attackerAlive = attackerFleet.filter(u => u.attack > 0).length > 0;
            const defenderAlive = defenderFleet.filter(u => u.attack > 0).length > 0;
            
            if (!attackerAlive || !defenderAlive) {
              // Play victory/defeat sound (only once per battle end)
              useEffect(() => {
                if (currentPlayerId === selectedAttacker && attackerAlive && !defenderAlive) {
                  audio.play('victory', { volume: 0.8 });
                } else if (currentPlayerId === selectedDefender && defenderAlive && !attackerAlive) {
                  audio.play('victory', { volume: 0.8 });
                } else if (currentPlayerId === selectedAttacker && !attackerAlive) {
                  audio.play('defeat', { volume: 0.6 });
                } else if (currentPlayerId === selectedDefender && !defenderAlive) {
                  audio.play('defeat', { volume: 0.6 });
                }
              }, []); // eslint-disable-line react-hooks/exhaustive-deps

              return (
                <div style={{ padding: '20px', background: 'rgba(251, 191, 36, 0.2)', borderRadius: '8px', textAlign: 'center' }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏆</div>
                  <h3 style={{ color: '#fbbf24', fontSize: '24px', marginBottom: '8px' }}>
                    {!attackerAlive && !defenderAlive ? 'Both Fleets Destroyed!' :
                     !attackerAlive ? (players.find(p => p.id === selectedDefender)?.name || 'Defender') + ' Wins!' :
                     (players.find(p => p.id === selectedAttacker)?.name || 'Attacker') + ' Wins!'}
                  </h3>
                  <p style={{ color: '#b8b8ff', fontSize: '14px', marginBottom: '16px' }}>
                    {!attackerAlive && attackerRetreating ? `${attacker?.name} retreated` :
                     !defenderAlive && defenderRetreating ? `${defender?.name} retreated` :
                     'Battle Complete'}
                  </p>
                  {isHost && (
                    <button className="ns-button ns-button--primary" onClick={resetBattle}>
                      🔄 New Battle
                    </button>
                  )}
                </div>
              );
            }
            
            return (
              <div style={{ padding: '16px', background: 'rgba(184, 184, 255, 0.1)', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ color: '#b8b8ff', fontSize: '14px' }}>
                  Both fleets remain - click Next Step to begin Round {currentRound + 1}
                </p>
              </div>
            );
          })()}
        </div>
      )}

      {/* Other Combat Steps Info */}
      {currentStep === 'announce-retreat' && (
        <div style={{ marginTop: '20px' }}>
          <h3 style={{ color: '#fbbf24', marginBottom: '10px', textAlign: 'center' }}>🏃 Announce Retreat</h3>
          <p style={{ fontSize: '14px', color: '#94a3b8', marginBottom: '15px', textAlign: 'center' }}>
            Players may announce they will retreat before rolling combat dice
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            {/* Attacker Retreat */}
            <div className="ns-panel" style={{ padding: '20px', borderColor: attacker?.color }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <h4 style={{ color: attacker?.color || '#ff6ec7', margin: 0 }}>
                  {attacker?.name || 'Attacker'}
                </h4>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {attackerFleet.filter(u => u.attack > 0).length} ships
                </div>
              </div>
              
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                background: attackerRetreating ? 'rgba(239, 68, 68, 0.1)' : 'rgba(30, 41, 59, 0.4)',
                border: `2px solid ${attackerRetreating ? '#ef4444' : '#475569'}`,
                borderRadius: '8px',
                cursor: (currentPlayerId === selectedAttacker || isHost) ? 'pointer' : 'not-allowed',
                opacity: (currentPlayerId === selectedAttacker || isHost) ? 1 : 0.5,
              }}>
                <input
                  type="checkbox"
                  checked={attackerRetreating}
                  onChange={(e) => setAttackerRetreating(e.target.checked)}
                  disabled={currentPlayerId !== selectedAttacker && !isHost}
                  style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                />
                <span style={{ color: attackerRetreating ? '#ef4444' : '#e2e8f0', fontWeight: '600', fontSize: '14px' }}>
                  {attackerRetreating ? '⚠️ Retreating!' : 'Announce Retreat'}
                </span>
              </label>

              {attackerRetreating && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#ef4444', fontStyle: 'italic' }}>
                  Will retreat to adjacent system after this step
                </div>
              )}
            </div>

            {/* Defender Retreat */}
            <div className="ns-panel" style={{ padding: '20px', borderColor: defender?.color }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <h4 style={{ color: defender?.color || '#b8b8ff', margin: 0 }}>
                  {defender?.name || 'Defender'}
                </h4>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {defenderFleet.filter(u => u.attack > 0).length} ships
                </div>
              </div>
              
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                background: defenderRetreating ? 'rgba(239, 68, 68, 0.1)' : 'rgba(30, 41, 59, 0.4)',
                border: `2px solid ${defenderRetreating ? '#ef4444' : '#475569'}`,
                borderRadius: '8px',
                cursor: (currentPlayerId === selectedDefender || isHost) ? 'pointer' : 'not-allowed',
                opacity: (currentPlayerId === selectedDefender || isHost) ? 1 : 0.5,
              }}>
                <input
                  type="checkbox"
                  checked={defenderRetreating}
                  onChange={(e) => setDefenderRetreating(e.target.checked)}
                  disabled={currentPlayerId !== selectedDefender && !isHost}
                  style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                />
                <span style={{ color: defenderRetreating ? '#ef4444' : '#e2e8f0', fontWeight: '600', fontSize: '14px' }}>
                  {defenderRetreating ? '⚠️ Retreating!' : 'Announce Retreat'}
                </span>
              </label>

              {defenderRetreating && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: '#ef4444', fontStyle: 'italic' }}>
                  Will retreat to adjacent system after this step
                </div>
              )}
            </div>
          </div>

          {(attackerRetreating || defenderRetreating) && (
            <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '6px', fontSize: '13px', color: '#ef4444', marginBottom: '16px' }}>
              ⚠️ {attackerRetreating && defenderRetreating ? 'Both players' : attackerRetreating ? attacker?.name : defender?.name} will retreat. Combat will end after retreat is executed.
            </div>
          )}
        </div>
      )}

      {currentStep === 'retreat' && (
        <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⬅️</div>
          <h3 style={{ color: '#fbbf24', fontSize: '18px', marginBottom: '8px' }}>Retreat</h3>
          <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '16px' }}>
            {attackerRetreating && defenderRetreating ? 'Both players retreat to adjacent systems' : 
             attackerRetreating ? `${attacker?.name} retreats to an adjacent system` :
             defenderRetreating ? `${defender?.name} retreats to an adjacent system` :
             'No retreats announced'}
          </p>
          <div style={{ fontSize: '13px', color: '#64748b' }}>
            Retreating ships move to an adjacent system containing a friendly planet or your units
          </div>
        </div>
      )}

      {currentStep !== 'setup' && currentStep !== 'anti-fighter' && currentStep !== 'space-cannon' && currentStep !== 'roll-dice' && currentStep !== 'assign-hits' && currentStep !== 'complete' && currentStep !== 'announce-retreat' && currentStep !== 'retreat' && (
        <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🏆</div>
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
            disabled={currentStep === 'complete' && (attackerFleet.filter(u => u.attack > 0).length === 0 || defenderFleet.filter(u => u.attack > 0).length === 0)}
          >
            {currentStep === 'complete' && attackerFleet.filter(u => u.attack > 0).length > 0 && defenderFleet.filter(u => u.attack > 0).length > 0 
              ? `Start Round ${currentRound + 1}` 
              : 'Next Step'}
          </button>
          <button
            onClick={() => {
              setCurrentStep('setup');
              setCurrentRound(1);
              setAttackerRolls([]);
              setDefenderRolls([]);
              setAfbRolls({ attacker: [], defender: [] });
              setSpaceCannonRolls({ attacker: [], defender: [] });
            }}
            className="ns-button"
            style={{ background: '#dc2626' }}
          >
            Reset Battle
          </button>
        </div>
      )}
    </div>
  );
}
