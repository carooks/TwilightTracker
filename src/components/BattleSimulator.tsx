import { useState } from 'react';

// Ship type definitions
interface ShipStats {
  name: string;
  attack: number;
  defense: number;
  hp: number;
  barrage?: { dice: number; threshold: number };
  bombard?: { dice: number; threshold: number };
}

interface Ship {
  id: string;
  type: string;
  stats: ShipStats;
  hp: number;
}

interface BattleRound {
  roundNumber: number;
  attackerHits: number;
  defenderHits: number;
  removedAttackers: Ship[];
  removedDefenders: Ship[];
  remainingAttackers: number;
  remainingDefenders: number;
}

interface BattleResult {
  winner: 'Attacker' | 'Defender' | 'Draw';
  rounds: BattleRound[];
  final: {
    attackers: number;
    defenders: number;
  };
}

interface FleetCounts {
  [key: string]: number;
}

const SHIP_TYPES: Record<string, ShipStats> = {
  fighter: { name: 'Fighter', attack: 9, defense: 9, hp: 1 },
  destroyer: { name: 'Destroyer', attack: 9, defense: 9, hp: 1, barrage: { dice: 2, threshold: 6 } },
  cruiser: { name: 'Cruiser', attack: 7, defense: 7, hp: 1 },
  carrier: { name: 'Carrier', attack: 9, defense: 9, hp: 1 },
  dreadnought: { name: 'Dreadnought', attack: 5, defense: 5, hp: 2, bombard: { dice: 1, threshold: 5 } },
  battleship: { name: 'Battleship', attack: 7, defense: 7, hp: 2 },
  warsun: { name: 'War Sun', attack: 3, defense: 3, hp: 3, bombard: { dice: 3, threshold: 3 } },
};

function rollDie(): number {
  return Math.floor(Math.random() * 10) + 1;
}

function rollMany(count: number, threshold: number): number {
  let hits = 0;
  for (let i = 0; i < count; i++) {
    if (rollDie() <= threshold) hits++;
  }
  return hits;
}

function expandFleet(counts: FleetCounts): Ship[] {
  const ships: Ship[] = [];
  Object.keys(counts).forEach((key) => {
    const count = Number(counts[key] || 0);
    for (let i = 0; i < count; i++) {
      const stats = SHIP_TYPES[key];
      if (stats) {
        ships.push({
          id: `${key}-${i + 1}`,
          type: key,
          stats,
          hp: stats.hp,
        });
      }
    }
  });
  return ships;
}

function simulateBattle(
  attackerCounts: FleetCounts,
  defenderCounts: FleetCounts,
  casualtyPriority: string[] = ['fighter', 'destroyer', 'cruiser', 'carrier', 'dreadnought', 'battleship', 'warsun']
): BattleResult {
  let attackers = expandFleet(attackerCounts);
  let defenders = expandFleet(defenderCounts);
  const rounds: BattleRound[] = [];
  let roundNum = 0;

  const allocateHits = (ships: Ship[], hits: number, priority: string[]): Ship[] => {
    const removed: Ship[] = [];
    while (hits > 0 && ships.length > 0) {
      let idx = -1;
      for (const t of priority) {
        idx = ships.findIndex((s) => s.type === t);
        if (idx !== -1) break;
      }
      if (idx === -1) idx = 0;
      ships[idx].hp--;
      if (ships[idx].hp <= 0) {
        removed.push(ships.splice(idx, 1)[0]);
      }
      hits--;
    }
    return removed;
  };

  while (attackers.length > 0 && defenders.length > 0 && roundNum < 20) {
    roundNum++;

    // Calculate hits
    const attackerHits = attackers.reduce((sum, s) => sum + rollMany(1, s.stats.attack), 0);
    const defenderHits = defenders.reduce((sum, s) => sum + rollMany(1, s.stats.defense), 0);

    // Allocate casualties
    const removedDefenders = allocateHits(defenders, attackerHits, casualtyPriority);
    const removedAttackers = allocateHits(attackers, defenderHits, casualtyPriority);

    rounds.push({
      roundNumber: roundNum,
      attackerHits,
      defenderHits,
      removedAttackers,
      removedDefenders,
      remainingAttackers: attackers.length,
      remainingDefenders: defenders.length,
    });
  }

  const winner =
    attackers.length > 0 && defenders.length === 0
      ? 'Attacker'
      : defenders.length > 0 && attackers.length === 0
      ? 'Defender'
      : 'Draw';

  return {
    winner,
    rounds,
    final: {
      attackers: attackers.length,
      defenders: defenders.length,
    },
  };
}

interface FleetControlsProps {
  side: string;
  counts: FleetCounts;
  setCounts: (counts: FleetCounts) => void;
}

function FleetControls({ side, counts, setCounts }: FleetControlsProps) {
  return (
    <div className="ns-panel" style={{ padding: '16px' }}>
      <h3 style={{ color: '#fbbf24', marginBottom: '12px', fontSize: '16px' }}>{side}</h3>
      {Object.keys(SHIP_TYPES).map((key) => (
        <label
          key={key}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
            color: '#e2e8f0',
          }}
        >
          <span>{SHIP_TYPES[key].name}</span>
          <input
            type="number"
            min="0"
            max="20"
            className="ns-input"
            style={{ width: '70px' }}
            value={counts[key] || 0}
            onChange={(e) =>
              setCounts({ ...counts, [key]: Math.max(0, Math.min(20, Number(e.target.value))) })
            }
          />
        </label>
      ))}
    </div>
  );
}

interface FleetVisualProps {
  title: string;
  counts: FleetCounts;
}

function FleetVisual({ title, counts }: FleetVisualProps) {
  const entries = Object.keys(SHIP_TYPES)
    .map((k) => ({
      key: k,
      name: SHIP_TYPES[k].name,
      count: Number(counts[k] || 0),
    }))
    .filter((e) => e.count > 0);

  if (entries.length === 0) {
    return (
      <div className="ns-panel" style={{ padding: '16px' }}>
        <div style={{ color: '#fbbf24', marginBottom: '8px', fontWeight: '600' }}>{title}</div>
        <div style={{ color: '#64748b', fontStyle: 'italic' }}>No ships</div>
      </div>
    );
  }

  return (
    <div className="ns-panel" style={{ padding: '16px' }}>
      <div style={{ color: '#fbbf24', marginBottom: '12px', fontWeight: '600' }}>{title}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {entries.map((e) => (
          <div
            key={e.key}
            style={{
              backgroundColor: 'rgba(34, 211, 238, 0.1)',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              borderRadius: '8px',
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '14px',
            }}
          >
            <span style={{ color: '#22d3ee' }}>{e.name}</span>
            <span style={{ color: '#94a3b8' }}>×{e.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BattleSimulator() {
  const defaultCounts = {
    attacker: { fighter: 4, destroyer: 2, cruiser: 1, dreadnought: 0, battleship: 0, carrier: 0, warsun: 0 },
    defender: { fighter: 3, destroyer: 1, cruiser: 1, dreadnought: 0, battleship: 0, carrier: 0, warsun: 0 },
  };

  const [attackerCounts, setAttackerCounts] = useState<FleetCounts>(defaultCounts.attacker);
  const [defenderCounts, setDefenderCounts] = useState<FleetCounts>(defaultCounts.defender);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [step, setStep] = useState(0);
  const [casualtyOrder] = useState(Object.keys(SHIP_TYPES));

  const runSimulation = () => {
    const res = simulateBattle(attackerCounts, defenderCounts, casualtyOrder);
    setResult(res);
    setStep(0);
  };

  const reset = () => {
    setAttackerCounts(defaultCounts.attacker);
    setDefenderCounts(defaultCounts.defender);
    setResult(null);
    setStep(0);
  };

  const rounds = result?.rounds || [];

  const deriveRemaining = (sideCounts: FleetCounts, roundsToStep: BattleRound[], side: 'attacker' | 'defender'): FleetCounts => {
    const remaining = { ...sideCounts };
    roundsToStep.forEach((rd) => {
      const losses = side === 'attacker' ? rd.removedAttackers : rd.removedDefenders;
      losses.forEach((s) => {
        const key = s.type;
        remaining[key] = Math.max(0, (remaining[key] || 0) - 1);
      });
    });
    return remaining;
  };

  const roundsUpToStep = rounds.slice(0, step + 1);
  const remainingA = result ? deriveRemaining(attackerCounts, roundsUpToStep, 'attacker') : attackerCounts;
  const remainingD = result ? deriveRemaining(defenderCounts, roundsUpToStep, 'defender') : defenderCounts;

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '24px', textAlign: 'center' }}>
        <h2 style={{ color: '#fbbf24', fontSize: '24px', marginBottom: '8px', textShadow: '0 0 10px rgba(251, 191, 36, 0.3)' }}>
          ⚔️ Battle Simulator
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>
          Configure fleets and simulate combat outcomes
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <FleetControls side="Attacker" counts={attackerCounts} setCounts={setAttackerCounts} />
        <FleetControls side="Defender" counts={defenderCounts} setCounts={setDefenderCounts} />
      </div>

      <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '20px' }}>
        <button className="ns-button ns-button--primary" onClick={runSimulation}>
          🎲 Simulate Battle
        </button>
        <button className="ns-button ns-button--ghost" onClick={reset}>
          🔄 Reset
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <FleetVisual title="Attacker Fleet" counts={remainingA} />
        <FleetVisual title="Defender Fleet" counts={remainingD} />
      </div>

      {!result && (
        <div className="ns-panel" style={{ padding: '40px', textAlign: 'center' }}>
          <p style={{ color: '#64748b', fontSize: '14px' }}>Configure fleets above and press "Simulate Battle"</p>
        </div>
      )}

      {result && (
        <div className="ns-panel" style={{ padding: '20px' }}>
          <div style={{ marginBottom: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
              <span style={{ color: '#94a3b8' }}>Winner: </span>
              <span
                style={{
                  color: result.winner === 'Attacker' ? '#ec4899' : result.winner === 'Defender' ? '#22d3ee' : '#fbbf24',
                }}
              >
                {result.winner}
              </span>
            </div>
            <div style={{ color: '#94a3b8', fontSize: '14px' }}>
              Remaining — Attacker: {result.final.attackers} • Defender: {result.final.defenders}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '16px' }}>
            <button
              className="ns-button ns-button--ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step <= 0}
            >
              ← Prev
            </button>
            <span style={{ color: '#fbbf24', fontSize: '14px', fontWeight: '600' }}>
              Round {Math.min(rounds.length, Math.max(1, step + 1))} / {rounds.length}
            </span>
            <button
              className="ns-button ns-button--ghost"
              onClick={() => setStep((s) => Math.min(rounds.length - 1, s + 1))}
              disabled={step >= rounds.length - 1}
            >
              Next →
            </button>
          </div>

          {rounds[step] && (
            <div
              style={{
                backgroundColor: 'rgba(17, 24, 39, 0.5)',
                borderRadius: '8px',
                padding: '16px',
                border: '1px solid rgba(251, 191, 36, 0.2)',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <div style={{ color: '#ec4899', fontWeight: '600', marginBottom: '8px' }}>Attacker</div>
                  <div style={{ color: '#94a3b8', fontSize: '14px' }}>
                    Hits: {rounds[step].attackerHits} • Casualties: {rounds[step].removedDefenders.length}
                  </div>
                  {rounds[step].removedDefenders.length > 0 && (
                    <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                      Lost: {rounds[step].removedDefenders.map((s) => s.stats.name).join(', ')}
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ color: '#22d3ee', fontWeight: '600', marginBottom: '8px' }}>Defender</div>
                  <div style={{ color: '#94a3b8', fontSize: '14px' }}>
                    Hits: {rounds[step].defenderHits} • Casualties: {rounds[step].removedAttackers.length}
                  </div>
                  {rounds[step].removedAttackers.length > 0 && (
                    <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                      Lost: {rounds[step].removedAttackers.map((s) => s.stats.name).join(', ')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
