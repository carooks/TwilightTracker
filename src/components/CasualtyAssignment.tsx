import { useState } from 'react';
import { CombatUnit } from '../types';
import { useAudio } from '../hooks/useAudio';

interface CasualtyAssignmentProps {
  playerName: string;
  playerColor: string;
  fleet: CombatUnit[];
  hitsToAssign: number;
  onAssignCasualties: (updatedFleet: CombatUnit[]) => void;
  disabled?: boolean;
}

export function CasualtyAssignment({
  playerName,
  playerColor,
  fleet,
  hitsToAssign,
  onAssignCasualties,
  disabled = false,
}: CasualtyAssignmentProps) {
  const [selectedUnits, setSelectedUnits] = useState<number[]>([]);
  const [localFleet, setLocalFleet] = useState<CombatUnit[]>(fleet);
  const audio = useAudio();

  // Calculate how many hits can still be assigned
  const assignedHits = selectedUnits.length;
  const remainingHits = hitsToAssign - assignedHits;

  const handleUnitClick = (index: number) => {
    if (disabled) return;

    const unit = localFleet[index];
    const isSelected = selectedUnits.includes(index);

    if (isSelected) {
      // Deselect unit
      setSelectedUnits(selectedUnits.filter(i => i !== index));
      // If it was damaged, restore to undamaged
      if (unit.damaged) {
        const updated = [...localFleet];
        updated[index] = { ...unit, damaged: false };
        setLocalFleet(updated);
      }
    } else {
      // Select unit for casualty
      if (remainingHits <= 0) return; // No more hits to assign

      if (unit.sustainDamage && !unit.damaged) {
        // First hit on sustain damage unit - mark as damaged
        const updated = [...localFleet];
        updated[index] = { ...unit, damaged: true };
        setLocalFleet(updated);
        setSelectedUnits([...selectedUnits, index]);
        audio.play('damage', { volume: 0.4 });
      } else {
        // Destroy unit (either no sustain, or already damaged)
        setSelectedUnits([...selectedUnits, index]);
        audio.play('hit', { volume: 0.5 });
      }
    }
  };

  const handleConfirmCasualties = () => {
    // Remove destroyed units and apply damage
    const updatedFleet = localFleet
      .map((unit, index) => {
        if (selectedUnits.includes(index)) {
          if (unit.sustainDamage && !unit.damaged) {
            // Should have been marked as damaged already, but double-check
            return { ...unit, damaged: true };
          }
          // Mark for removal (both damaged sustain units taking 2nd hit, and non-sustain)
          return null;
        }
        return unit;
      })
      .filter((unit): unit is CombatUnit => {
        if (!unit) return false;
        // Remove units that are selected AND either don't have sustain or are already damaged
        const index = localFleet.indexOf(unit);
        if (selectedUnits.includes(index)) {
          return unit.sustainDamage && !localFleet[index].damaged; // Keep if sustain and this is first hit
        }
        return true;
      });

    onAssignCasualties(updatedFleet);
  };

  // Auto-assign casualties (prioritize non-sustain, then lowest cost)
  const handleAutoAssign = () => {
    if (disabled) return;

    const casualtyPriority = [...localFleet].map((unit, index) => ({ unit, index }));
    
    // Sort by priority: non-sustain first, then by combat value (weakest first)
    casualtyPriority.sort((a, b) => {
      // Already damaged sustain units should be removed first
      if (a.unit.damaged && !b.unit.damaged) return -1;
      if (!a.unit.damaged && b.unit.damaged) return 1;
      
      // Non-sustain before sustain
      if (!a.unit.sustainDamage && b.unit.sustainDamage) return -1;
      if (a.unit.sustainDamage && !b.unit.sustainDamage) return 1;
      
      // Lower combat value first (fighters before dreadnoughts)
      return b.unit.combat - a.unit.combat;
    });

    const newSelected: number[] = [];
    const newFleet = [...localFleet];
    let hitsRemaining = hitsToAssign;

    for (const { index } of casualtyPriority) {
      if (hitsRemaining <= 0) break;

      const unit = newFleet[index];
      
      if (unit.sustainDamage && !unit.damaged) {
        // First hit - mark as damaged
        newFleet[index] = { ...unit, damaged: true };
        newSelected.push(index);
        hitsRemaining--;
      } else if (!unit.sustainDamage || unit.damaged) {
        // Destroy unit
        newSelected.push(index);
        hitsRemaining--;
      }
    }

    setLocalFleet(newFleet);
    setSelectedUnits(newSelected);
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
          const isSelected = selectedUnits.includes(index);
          const willBeDestroyed = isSelected && (!unit.sustainDamage || unit.damaged);
          const willBeDamaged = isSelected && unit.sustainDamage && !unit.damaged;

          return (
            <div
              key={index}
              onClick={() => handleUnitClick(index)}
              style={{
                padding: '8px',
                background: isSelected ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                border: `2px solid ${isSelected ? '#ef4444' : '#475569'}`,
                borderRadius: '6px',
                cursor: disabled ? 'not-allowed' : 'pointer',
                textAlign: 'center',
                position: 'relative',
                opacity: willBeDestroyed ? 0.5 : 1,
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
                  {unit.damaged ? 'DAMAGED' : 'SUSTAIN'}
                </div>
              )}
              <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                {unit.combat}+
              </div>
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
