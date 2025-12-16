import { useEffect, useMemo, useState } from 'react';
import { CombatUnit } from '../types';
import { useAudio } from '../hooks/useAudio';

interface CasualtyAssignmentProps {
  playerName: string;
  playerColor: string;
  fleet: CombatUnit[];
  hitsToAssign: number;
  onAssignCasualties: (updatedFleet: CombatUnit[]) => void;
  disabled?: boolean;
  isUnitEligible?: (unit: CombatUnit) => boolean;
}

export function CasualtyAssignment({
  playerName,
  playerColor,
  fleet,
  hitsToAssign,
  onAssignCasualties,
  disabled = false,
  isUnitEligible,
}: CasualtyAssignmentProps) {
  const [assignedHits, setAssignedHits] = useState<number[]>([]);
  const [localFleet, setLocalFleet] = useState<CombatUnit[]>(fleet);
  const [baselineDamaged, setBaselineDamaged] = useState<boolean[]>([]);
  const audio = useAudio();

  const eligibleByIndex = useMemo(() => {
    const predicate = isUnitEligible ?? (() => true);
    return localFleet.map((u) => predicate(u));
  }, [isUnitEligible, localFleet]);

  useEffect(() => {
    setLocalFleet(fleet);
    setAssignedHits(new Array(fleet.length).fill(0));
    setBaselineDamaged(fleet.map((u) => Boolean(u.damaged)));
  }, [fleet, hitsToAssign]);

  // Calculate how many hits can still be assigned
  const totalAssigned = assignedHits.reduce((sum, v) => sum + v, 0);
  const remainingHits = hitsToAssign - totalAssigned;

  const getMaxAssignableToUnit = (unit: CombatUnit, index: number) => {
    if (!eligibleByIndex[index]) return 0;
    if (!unit.sustainDamage) return 1;
    return baselineDamaged[index] ? 1 : 2;
  };

  const applyVisualDamageState = (fleetToUpdate: CombatUnit[], hitsByIndex: number[]) => {
    return fleetToUpdate.map((unit, index) => {
      if (!unit.sustainDamage) return unit;
      if (baselineDamaged[index]) return { ...unit, damaged: true };
      const shouldBeDamaged = hitsByIndex[index] >= 1;
      return { ...unit, damaged: shouldBeDamaged };
    });
  };

  const handleUnitClick = (index: number) => {
    if (disabled) return;

    const unit = localFleet[index];
    if (!unit) return;
    if (!eligibleByIndex[index]) return;

    const maxAssignable = getMaxAssignableToUnit(unit, index);
    if (maxAssignable <= 0) return;

    const current = assignedHits[index] ?? 0;
    let next = current;

    // Cycle assignment: 0 -> 1 -> 2 -> 0 (sustain), 0 -> 1 -> 0 (non-sustain)
    if (current < maxAssignable) {
      if (remainingHits <= 0) return;
      next = current + 1;
    } else {
      next = 0;
    }

    const updatedHits = [...assignedHits];
    updatedHits[index] = next;
    setAssignedHits(updatedHits);
    setLocalFleet(applyVisualDamageState([...localFleet], updatedHits));

    if (next === 0) {
      audio.play('button-click', { volume: 0.25 });
    } else if (unit.sustainDamage && !baselineDamaged[index] && next === 1) {
      audio.play('damage', { volume: 0.4 });
    } else {
      audio.play('hit', { volume: 0.5 });
    }
  };

  const handleConfirmCasualties = () => {
    if (disabled) return;

    const updatedFleet: CombatUnit[] = [];
    for (let index = 0; index < localFleet.length; index++) {
      const unit = localFleet[index];
      const hitsOnUnit = assignedHits[index] ?? 0;

      if (hitsOnUnit <= 0) {
        // Keep unit as-is (but preserve baseline damaged state)
        if (unit.sustainDamage && baselineDamaged[index]) {
          updatedFleet.push({ ...unit, damaged: true });
        } else {
          updatedFleet.push(unit);
        }
        continue;
      }

      // Ineligible units should never receive hits; ignore just in case.
      if (!eligibleByIndex[index]) {
        updatedFleet.push(unit);
        continue;
      }

      if (!unit.sustainDamage) {
        // Any hit destroys.
        continue;
      }

      if (baselineDamaged[index]) {
        // Already damaged sustain: 1 hit destroys.
        continue;
      }

      // Not previously damaged sustain.
      if (hitsOnUnit >= 2) {
        continue; // destroyed
      }

      // First hit: keep but mark damaged.
      updatedFleet.push({ ...unit, damaged: true });
    }

    onAssignCasualties(updatedFleet);
  };

  // Auto-assign casualties (prioritize non-sustain, then lowest cost)
  const handleAutoAssign = () => {
    if (disabled) return;

    const casualtyPriority = [...localFleet].map((unit, index) => ({ unit, index }));

    casualtyPriority.sort((a, b) => {
      const aEligible = eligibleByIndex[a.index];
      const bEligible = eligibleByIndex[b.index];
      if (aEligible && !bEligible) return -1;
      if (!aEligible && bEligible) return 1;

      // Already damaged sustain should be removed first.
      const aAlreadyDamaged = a.unit.sustainDamage && baselineDamaged[a.index];
      const bAlreadyDamaged = b.unit.sustainDamage && baselineDamaged[b.index];
      if (aAlreadyDamaged && !bAlreadyDamaged) return -1;
      if (!aAlreadyDamaged && bAlreadyDamaged) return 1;

      // Non-sustain before sustain.
      if (!a.unit.sustainDamage && b.unit.sustainDamage) return -1;
      if (a.unit.sustainDamage && !b.unit.sustainDamage) return 1;

      // Then weakest first (higher combat number = weaker unit in TI4).
      return b.unit.combat - a.unit.combat;
    });

    const newHits = new Array(localFleet.length).fill(0);
    let hitsRemaining = hitsToAssign;

    for (const { index } of casualtyPriority) {
      if (hitsRemaining <= 0) break;
      const unit = localFleet[index];
      const maxAssignable = getMaxAssignableToUnit(unit, index);
      if (maxAssignable <= 0) continue;

      const toAssign = Math.min(maxAssignable, hitsRemaining);
      newHits[index] = toAssign;
      hitsRemaining -= toAssign;
    }

    setAssignedHits(newHits);
    setLocalFleet(applyVisualDamageState([...localFleet], newHits));
  };

  return (
    <div className="ns-panel" style={{ padding: '16px', borderColor: playerColor }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h4 style={{ color: playerColor, margin: 0 }}>
          {playerName} - {hitsToAssign} Hits to Assign
        </h4>
        {!disabled && (
          <button
            onClick={handleAutoAssign}
            style={{
              padding: '4px 12px',
              fontSize: '12px',
              backgroundColor: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Auto-Assign
          </button>
        )}
      </div>

      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '12px',
        padding: '8px',
        background: remainingHits > 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)',
        borderRadius: '4px',
      }}>
        <div style={{ fontSize: '14px', color: remainingHits > 0 ? '#ef4444' : '#22c55e' }}>
          {remainingHits > 0 ? (
            <>⚠️ {remainingHits} hit{remainingHits !== 1 ? 's' : ''} remaining</>
          ) : (
            <>✓ All hits assigned</>
          )}
        </div>
      </div>

      {/* Unit Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
        gap: '8px',
        marginBottom: '12px',
      }}>
        {localFleet.map((unit, index) => {
          const unitAssignedHits = assignedHits[index] ?? 0;
          const isEligible = eligibleByIndex[index];
          const isSelected = unitAssignedHits > 0;
          const willBeDestroyed =
            isSelected &&
            (!unit.sustainDamage || (unit.sustainDamage && (baselineDamaged[index] || unitAssignedHits >= 2)));
          const willBeDamaged = isSelected && unit.sustainDamage && !baselineDamaged[index] && unitAssignedHits === 1;

          return (
            <div
              key={index}
              onClick={() => handleUnitClick(index)}
              style={{
                padding: '8px',
                background: isSelected ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                border: `2px solid ${isSelected ? '#ef4444' : '#475569'}`,
                borderRadius: '6px',
                cursor: disabled || !isEligible ? 'not-allowed' : 'pointer',
                textAlign: 'center',
                position: 'relative',
                opacity: !isEligible ? 0.35 : willBeDestroyed ? 0.5 : 1,
                transform: isSelected ? 'scale(0.95)' : 'scale(1)',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ fontSize: '20px', marginBottom: '4px' }}>
                {willBeDestroyed && '💥'}
                {willBeDamaged && '⚠️'}
                {!isSelected && unit.damaged && '🔧'}
              </div>
              <div style={{ fontSize: '11px', color: '#e2e8f0', fontWeight: '600' }}>
                {unit.type}
              </div>
              {unit.sustainDamage && (
                <div style={{ fontSize: '9px', color: '#fbbf24', marginTop: '2px' }}>
                  {baselineDamaged[index] || unit.damaged ? 'DAMAGED' : 'SUSTAIN'}
                </div>
              )}
              <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                {unit.combat}+
              </div>

              {isSelected && (
                <div
                  style={{
                    position: 'absolute',
                    top: '6px',
                    right: '6px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '9px',
                    background: '#ef4444',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title={`${unitAssignedHits} hit${unitAssignedHits !== 1 ? 's' : ''} assigned`}
                >
                  {unitAssignedHits}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirm Button */}
      {!disabled && (
        <button
          onClick={handleConfirmCasualties}
          disabled={remainingHits !== 0}
          style={{
            width: '100%',
            padding: '10px',
            fontSize: '14px',
            fontWeight: '600',
            backgroundColor: remainingHits === 0 ? '#10b981' : '#6b7280',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: remainingHits === 0 ? 'pointer' : 'not-allowed',
            opacity: remainingHits === 0 ? 1 : 0.5,
          }}
        >
          {remainingHits === 0 ? '✓ Confirm Casualties' : `⚠️ Assign ${remainingHits} more hit${remainingHits !== 1 ? 's' : ''}`}
        </button>
      )}

      {/* Legend */}
      <div style={{ marginTop: '12px', fontSize: '11px', color: '#94a3b8', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div>💥 = Destroyed</div>
        <div>⚠️ = Damaged</div>
        <div>🔧 = Already Damaged</div>
      </div>
    </div>
  );
}
