import { Phase } from '../types';

interface PhaseSelectorProps {
  currentPhase: Phase;
  onPhaseChange: (phase: Phase) => void;
}

const PHASES: Phase[] = ['Strategy', 'Action', 'Status', 'Agenda'];

export function PhaseSelector({ currentPhase, onPhaseChange }: PhaseSelectorProps) {
  return (
    <div className="phase-buttons-container" style={{ alignItems: 'center' }}>
      <strong style={{ fontSize: '14px', color: 'var(--ns-accent-gold)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Phase:</strong>
      {PHASES.map((phase) => {
        const isActive = currentPhase === phase;
        
        return (
          <button
            key={phase}
            onClick={() => onPhaseChange(phase)}
            className={`phase-button ${isActive ? 'phase-button--active' : ''}`}
          >
            {phase}
          </button>
        );
      })}
    </div>
  );
}
