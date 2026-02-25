import type { GameState, Phase } from '../types';

const CHECKLIST_ITEMS: Record<Phase, Array<{ id: string; label: string }>> = {
  Strategy: [
    { id: 'deal-strategy', label: 'Deal / assign strategy cards' },
    { id: 'set-speaker', label: 'Confirm speaker token' },
    { id: 'ready-action', label: 'Ready to begin Action phase' },
  ],
  Action: [
    { id: 'start-turns', label: 'Start turns (turn order / timers ready)' },
    { id: 'track-passes', label: 'Track passes' },
    { id: 'proceed-status', label: 'Proceed to Status phase when ready' },
  ],
  Status: [
    { id: 'score-objectives', label: 'Score objectives' },
    { id: 'cleanup', label: 'Cleanup (ready, draw, etc.)' },
    { id: 'next-round', label: 'Advance to next round (or Agenda if unlocked)' },
  ],
  Agenda: [
    { id: 'reveal', label: 'Reveal and resolve agenda(s)' },
    { id: 'vote', label: 'Vote and record outcomes' },
    { id: 'end-agenda', label: 'End Agenda phase / advance' },
  ],
};

function makeKey(roundNumber: number, phase: Phase, itemId: string): string {
  return `${roundNumber}:${phase}:${itemId}`;
}

interface PhaseChecklistPanelProps {
  gameState: GameState;
  onUpdateGameState?: (updates: Partial<GameState>) => void;
  readOnly?: boolean;
}

export function PhaseChecklistPanel({
  gameState,
  onUpdateGameState,
  readOnly,
}: PhaseChecklistPanelProps) {
  const items = CHECKLIST_ITEMS[gameState.currentPhase] || [];
  const checklist = gameState.phaseChecklist || {};

  const canEdit = Boolean(onUpdateGameState) && !readOnly;

  const doneCount = items.reduce((count, item) => {
    const key = makeKey(gameState.currentRound, gameState.currentPhase, item.id);
    return count + (checklist[key] ? 1 : 0);
  }, 0);

  const handleToggle = (itemId: string) => {
    if (!canEdit || !onUpdateGameState) return;

    const key = makeKey(gameState.currentRound, gameState.currentPhase, itemId);
    onUpdateGameState({
      phaseChecklist: {
        ...checklist,
        [key]: !checklist[key],
      },
    });
  };

  return (
    <div className="ns-panel" style={{ marginBottom: '16px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <h3 style={{ margin: 0 }}>Phase Checklist</h3>
        <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
          {doneCount}/{items.length} done
        </div>
      </div>

      <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {items.map((item) => {
          const key = makeKey(gameState.currentRound, gameState.currentPhase, item.id);
          const checked = Boolean(checklist[key]);
          return (
            <label
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: canEdit ? 'pointer' : 'default',
                opacity: canEdit ? 1 : 0.85,
              }}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!canEdit}
                onChange={() => handleToggle(item.id)}
              />
              <span style={{ color: 'var(--ns-text-main)' }}>{item.label}</span>
            </label>
          );
        })}
      </div>

      {!canEdit && (
        <div style={{ marginTop: '10px', color: 'var(--ns-text-muted)', fontSize: '0.85rem' }}>
          Host-controlled
        </div>
      )}
    </div>
  );
}
