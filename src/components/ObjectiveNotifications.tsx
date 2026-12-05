import { useState, useEffect } from 'react';
import { Player, GameState, Objective } from '../types';
import { getNotifiableObjectives, ObjectiveEligibility } from '../utils/objectiveDetection';
import { useAudio } from '../hooks/useAudio';

interface ObjectiveNotificationsProps {
  player: Player;
  gameState: GameState;
  onScoreObjective: (objective: Objective) => void;
}

export function ObjectiveNotifications({
  player,
  gameState,
  onScoreObjective,
}: ObjectiveNotificationsProps) {
  const [notifications, setNotifications] = useState<ObjectiveEligibility[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const audio = useAudio();

  // Check for scorable objectives
  useEffect(() => {
    if (gameState.currentPhase !== 'Status') {
      // Keep the same objects when already empty so this effect doesn't loop.
      setNotifications((prev) => (prev.length ? [] : prev));
      setDismissed((prev) => (prev.size ? new Set() : prev));
      return;
    }

    const eligible = getNotifiableObjectives(player, gameState);
    
    // Filter out dismissed notifications
    const newNotifications = eligible.filter(
      e => !dismissed.has(e.objectiveId)
    );

    // Play sound if new notifications appeared
    setNotifications((prev) => {
      if (newNotifications.length > prev.length) {
        audio.play('notify', { volume: 0.5 });
      }
      return JSON.stringify(prev) === JSON.stringify(newNotifications) ? prev : newNotifications;
    });
  }, [player, gameState, dismissed, audio]);

  const handleDismiss = (objectiveId: string) => {
    setDismissed(prev => new Set([...prev, objectiveId]));
  };

  const handleQuickScore = (eligibility: ObjectiveEligibility) => {
    const objective = gameState.objectives.find(o => o.id === eligibility.objectiveId);
    if (objective) {
      onScoreObjective(objective);
      handleDismiss(eligibility.objectiveId);
    }
  };

  if (notifications.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '80px',
        right: '20px',
        zIndex: 9999,
        maxWidth: '350px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {notifications.map((eligibility) => {
        const objective = gameState.objectives.find(o => o.id === eligibility.objectiveId);
        if (!objective) return null;

        return (
          <div
            key={eligibility.objectiveId}
            style={{
              backgroundColor: '#0f172a',
              border: '2px solid #fbbf24',
              borderRadius: '12px',
              padding: '16px',
              boxShadow: '0 8px 24px rgba(251, 191, 36, 0.3)',
              animation: 'slideInRight 0.3s ease-out',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'start',
                marginBottom: '8px',
              }}
            >
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    color: '#fbbf24',
                    fontSize: '14px',
                    fontWeight: '700',
                    marginBottom: '4px',
                  }}
                >
                  🎯 You can score this!
                </div>
                <div
                  style={{
                    color: '#e2e8f0',
                    fontSize: '13px',
                    fontWeight: '600',
                  }}
                >
                  {objective.name}
                </div>
              </div>
              <button
                onClick={() => handleDismiss(eligibility.objectiveId)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontSize: '18px',
                  padding: '0',
                  marginLeft: '8px',
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                color: '#10b981',
                fontSize: '12px',
                marginBottom: '12px',
              }}
            >
              {eligibility.reason}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => handleQuickScore(eligibility)}
                style={{
                  flex: 1,
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                ✓ Score Now
              </button>
              <button
                onClick={() => handleDismiss(eligibility.objectiveId)}
                style={{
                  backgroundColor: '#374151',
                  color: '#94a3b8',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Later
              </button>
            </div>
          </div>
        );
      })}

      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
