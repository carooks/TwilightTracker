import { useEffect, useMemo, useState } from 'react';
import {
  calculateOdds,
  GROUND_TYPES,
  SHIP_TYPES,
  UNIT_LABELS,
  UPGRADABLE,
  unitStats,
  type BattleInput,
  type OddsResult,
  type SideInput,
  type UnitType,
} from '../lib/combat/odds';

const emptySide = (): SideInput => ({ units: {}, upgrades: {}, flagship: { combat: 7, dice: 2 }, pds: 0, pdsUpgraded: false, modifier: 0 });

const TRIALS = 5000;

function pct(n: number, total: number) {
  return `${Math.round((n / total) * 100)}%`;
}

function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const btn = {
    width: 32,
    height: 32,
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#0f172a',
    color: '#e5e7eb',
    fontSize: 18,
    cursor: 'pointer',
    lineHeight: 1,
  } as const;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button type="button" style={btn} aria-label={`One fewer ${label}`} onClick={() => onChange(Math.max(0, value - 1))}>
        −
      </button>
      <span style={{ minWidth: 22, textAlign: 'center', color: value ? '#f1f5f9' : '#64748b', fontWeight: 600 }} aria-label={`${label} count`}>
        {value}
      </span>
      <button type="button" style={btn} aria-label={`One more ${label}`} onClick={() => onChange(Math.min(30, value + 1))}>
        +
      </button>
    </div>
  );
}

function SideEditor({
  title,
  color,
  side,
  onChange,
  kind,
  isDefender,
}: {
  title: string;
  color: string;
  side: SideInput;
  onChange: (s: SideInput) => void;
  kind: 'space' | 'ground';
  isDefender: boolean;
}) {
  const types: UnitType[] = kind === 'space' ? SHIP_TYPES : GROUND_TYPES;
  // In ground combat the attacker's dreadnoughts and war suns bombard from orbit.
  const orbit: UnitType[] = kind === 'ground' && !isDefender ? ['dreadnought', 'warSun'] : [];
  const setUnits = (t: UnitType, n: number) => onChange({ ...side, units: { ...side.units, [t]: n } });
  const setUpgrade = (t: UnitType, v: boolean) => onChange({ ...side, upgrades: { ...side.upgrades, [t]: v } });
  const showPds = kind === 'space' || isDefender;

  return (
    <section className="ns-panel" style={{ padding: 14, borderColor: color, flex: '1 1 300px', minWidth: 0 }}>
      <h3 style={{ margin: '0 0 10px', color }}>{title}</h3>
      {[...types, ...orbit].map((t, i) => {
        const s = unitStats(t, !!side.upgrades[t], side.flagship);
        const isOrbit = i >= types.length;
        return (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: i ? '1px solid #1f2937' : 'none', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 120px', minWidth: 0 }}>
              <div style={{ color: '#e5e7eb' }}>
                {UNIT_LABELS[t]}
                {isOrbit && <span style={{ color: '#64748b', fontSize: 12 }}> (in orbit, bombards)</span>}
              </div>
              <div style={{ color: '#64748b', fontSize: 12 }}>
                {isOrbit
                  ? `Bombardment ${s.bombard?.[0]}${s.bombard && s.bombard[1] > 1 ? ` x${s.bombard[1]}` : ''}`
                  : `Hits on ${s.combat}${s.dice > 1 ? ` x${s.dice}` : ''}${s.sustain ? ', sustain' : ''}${s.afb ? `, AFB ${s.afb[0]} x${s.afb[1]}` : ''}`}
              </div>
            </div>
            {UPGRADABLE.includes(t) && !isOrbit && (
              <label style={{ color: '#94a3b8', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" checked={!!side.upgrades[t]} onChange={(e) => setUpgrade(t, e.target.checked)} />
                II
              </label>
            )}
            <Stepper value={side.units[t] ?? 0} onChange={(n) => setUnits(t, n)} label={UNIT_LABELS[t]} />
          </div>
        );
      })}

      {kind === 'space' && (side.units.flagship ?? 0) > 0 && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: '#94a3b8', fontSize: 13, padding: '6px 0', flexWrap: 'wrap' }}>
          Flagship hits on
          <input
            type="number"
            min={1}
            max={10}
            className="ns-input"
            value={side.flagship?.combat ?? 7}
            onChange={(e) => onChange({ ...side, flagship: { dice: side.flagship?.dice ?? 2, combat: Number(e.target.value) || 7 } })}
            style={{ width: 64 }}
            aria-label="Flagship combat value"
          />
          dice
          <input
            type="number"
            min={1}
            max={5}
            className="ns-input"
            value={side.flagship?.dice ?? 2}
            onChange={(e) => onChange({ ...side, flagship: { combat: side.flagship?.combat ?? 7, dice: Number(e.target.value) || 1 } })}
            style={{ width: 64 }}
            aria-label="Flagship dice"
          />
        </div>
      )}

      <div style={{ borderTop: '1px solid #1f2937', marginTop: 6, paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {showPds && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 120px', color: '#e5e7eb' }}>
              {kind === 'space' ? 'PDS in range' : 'PDS on the planet'}
              <div style={{ color: '#64748b', fontSize: 12 }}>Space cannon {side.pdsUpgraded ? 5 : 6}</div>
            </div>
            <label style={{ color: '#94a3b8', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
              <input type="checkbox" checked={!!side.pdsUpgraded} onChange={(e) => onChange({ ...side, pdsUpgraded: e.target.checked })} />
              II
            </label>
            <Stepper value={side.pds ?? 0} onChange={(n) => onChange({ ...side, pds: n })} label="PDS" />
          </div>
        )}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 13 }}>
          Combat roll modifier
          <select
            className="ns-select"
            value={side.modifier ?? 0}
            onChange={(e) => onChange({ ...side, modifier: Number(e.target.value) })}
            style={{ padding: '4px 8px' }}
          >
            {[-2, -1, 0, 1, 2].map((m) => (
              <option key={m} value={m}>
                {m > 0 ? `+${m}` : m}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

function Survivors({ survivors }: { survivors: OddsResult['attackerSurvivors'] }) {
  const entries = (Object.entries(survivors) as [UnitType, number][]).filter(([, n]) => n >= 0.05);
  if (!entries.length) return <span style={{ color: '#64748b' }}>nothing</span>;
  return <>{entries.map(([t, n]) => `${n.toFixed(1)} ${UNIT_LABELS[t].toLowerCase()}`).join(', ')}</>;
}

/** Monte Carlo odds for a space or ground combat. */
export function OddsCalculator() {
  const [kind, setKind] = useState<'space' | 'ground'>('space');
  const [attacker, setAttacker] = useState<SideInput>(() => ({ ...emptySide(), units: { carrier: 1, cruiser: 1, fighter: 2 } }));
  const [defender, setDefender] = useState<SideInput>(() => ({ ...emptySide(), units: { destroyer: 1, fighter: 2 } }));
  const [shield, setShield] = useState(false);
  const [result, setResult] = useState<OddsResult | null>(null);

  const input: BattleInput = useMemo(
    () => ({ kind, attacker, defender, planetaryShield: kind === 'ground' && shield }),
    [kind, attacker, defender, shield],
  );

  // Recalculate shortly after the last change; 5,000 battles take a few milliseconds.
  useEffect(() => {
    const id = window.setTimeout(() => setResult(calculateOdds(input, TRIALS)), 120);
    return () => window.clearTimeout(id);
  }, [input]);

  const swap = () => {
    setAttacker(defender);
    setDefender(attacker);
  };

  const total = result?.trials ?? 1;
  const bar = (n: number, color: string) => (
    <div style={{ width: `${(n / total) * 100}%`, background: color, transition: 'width 0.25s' }} />
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="hud-tabs" role="tablist" style={{ display: 'flex', gap: 6 }}>
          {(['space', 'ground'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={`hud-tab${kind === k ? ' hud-tab--active' : ''}`} onClick={() => setKind(k)}>
              {k === 'space' ? 'Space combat' : 'Ground combat'}
            </button>
          ))}
        </div>
        <span style={{ flex: 1 }} />
        {kind === 'ground' && (
          <label style={{ color: '#94a3b8', fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={shield} onChange={(e) => setShield(e.target.checked)} />
            Planetary shield (stops bombardment except war suns)
          </label>
        )}
        <button type="button" className="ns-button ns-button--ghost" onClick={swap}>
          Swap sides
        </button>
      </div>

      {result && (
        <section className="ns-panel" aria-live="polite" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
            <div>
              <div style={{ color: '#f87171', fontSize: 28, fontWeight: 700 }}>{pct(result.attackerWins, total)}</div>
              <div style={{ color: '#94a3b8', fontSize: 12 }}>Attacker wins</div>
            </div>
            {result.draws > 0 && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: '#cbd5e1', fontSize: 28, fontWeight: 700 }}>{pct(result.draws, total)}</div>
                <div style={{ color: '#94a3b8', fontSize: 12 }}>Both wiped out</div>
              </div>
            )}
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#60a5fa', fontSize: 28, fontWeight: 700 }}>{pct(result.defenderWins, total)}</div>
              <div style={{ color: '#94a3b8', fontSize: 12 }}>Defender wins</div>
            </div>
          </div>
          <div style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', background: '#1f2937' }}>
            {bar(result.attackerWins, '#ef4444')}
            {bar(result.draws, '#64748b')}
            {bar(result.defenderWins, '#3b82f6')}
          </div>
          <div style={{ color: '#94a3b8', fontSize: 13, marginTop: 10, lineHeight: 1.5 }}>
            <div>
              Attacker keeps on average: <Survivors survivors={result.attackerSurvivors} />
            </div>
            <div>
              Defender keeps on average: <Survivors survivors={result.defenderSurvivors} />
            </div>
            <div>
              About {result.averageRounds.toFixed(1)} combat rounds. Based on {TRIALS.toLocaleString()} simulated battles, with no retreats,
              action cards or faction abilities.
            </div>
          </div>
        </section>
      )}

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <SideEditor title="Attacker" color="#f87171" side={attacker} onChange={setAttacker} kind={kind} isDefender={false} />
        <SideEditor title="Defender" color="#60a5fa" side={defender} onChange={setDefender} kind={kind} isDefender />
      </div>
    </div>
  );
}
