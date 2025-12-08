import { Phase } from '../types';

interface PhaseSelectorProps {
  currentPhase: Phase;
  onPhaseChange: (phase: Phase) => void;
}

const PHASES: Phase[] = ['Strategy', 'Action', 'Status', 'Agenda'];

const PHASE_COLORS: Record<Phase, string> = {
  Strategy: '#8b5cf6', // Violet
  Action: '#14b8a6',   // Teal
  Status: '#fbbf24',   // Gold
  Agenda: '#d946ef',   // Magenta
};

export function PhaseSelector({ currentPhase, onPhaseChange }: PhaseSelectorProps) {
  return (
    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
      <strong style={{ fontSize: '16px', color: '#e5e7eb' }}>Phase:</strong>
      {PHASES.map((phase) => {
        const phaseColor = PHASE_COLORS[phase];
        const isActive = currentPhase === phase;
        
        return (
          <button
            key={phase}
            onClick={() => onPhaseChange(phase)}
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: isActive ? 'bold' : 'normal',
              backgroundColor: isActive ? phaseColor : '#0b1020',
              color: isActive ? '#050814' : '#9ca3af',
              border: `2px solid ${isActive ? phaseColor : '#374151'}`,
              borderRadius: '20px',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: isActive ? `0 0 15px ${phaseColor}80` : 'none',
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = phaseColor;
                e.currentTarget.style.color = phaseColor;
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = '#374151';
                e.currentTarget.style.color = '#9ca3af';
              }
            }}
          >
            {/* TODO: Add phase-specific icons */}
            {/* <img src={`/assets/icon-phase-${phase.toLowerCase()}.svg`} style={{width: '16px', marginRight: '4px'}} /> */}
            {phase}
          </button>
        );
      })}
    </div>
  );
}
