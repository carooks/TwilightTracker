interface StatusPhasePanelProps {
  mecaxTaken: boolean;
  custodiansClaimed: boolean;
  agendaUnlocked: boolean;
  onToggleMecaxCustodians: (value: boolean) => void;
  onProceedToAgenda: () => void;
  onNextRound: () => void;
}

export function StatusPhasePanel({
  mecaxTaken,
  custodiansClaimed,
  agendaUnlocked,
  onToggleMecaxCustodians,
  onProceedToAgenda,
  onNextRound,
}: StatusPhasePanelProps) {
  const mecaxAndCustodians = mecaxTaken && custodiansClaimed;

  return (
    <div style={{
      backgroundColor: '#0f172a',
      border: '2px solid #10b981',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '24px',
    }}>
      <h2 style={{
        fontSize: '24px',
        fontWeight: 'bold',
        color: '#10b981',
        marginBottom: '16px',
        textAlign: 'center',
      }}>
        📊 Status Phase
      </h2>
      
      <p style={{
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: '24px',
      }}>
        Score objectives and ready resources
      </p>

      {/* Objectives scoring section */}
      <div style={{
        backgroundColor: '#1e293b',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '16px',
      }}>
        <h3 style={{
          fontSize: '16px',
          fontWeight: '600',
          color: '#f1f5f9',
          marginBottom: '12px',
        }}>
          Objective Scoring
        </h3>
        <p style={{
          color: '#94a3b8',
          fontSize: '14px',
        }}>
          Use the Objectives modal to score public and secret objectives
        </p>
      </div>

      {/* Mecatol / Custodians toggle */}
      <div style={{
        backgroundColor: '#1e293b',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '24px',
      }}>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          cursor: 'pointer',
        }}>
          <input
            type="checkbox"
            checked={mecaxAndCustodians}
            onChange={(e) => onToggleMecaxCustodians(e.target.checked)}
            style={{
              width: '20px',
              height: '20px',
              cursor: 'pointer',
            }}
          />
          <div>
            <div style={{
              color: '#f1f5f9',
              fontWeight: '600',
              marginBottom: '4px',
            }}>
              Mecatol Rex Controlled & Custodians Claimed
            </div>
            <div style={{
              color: '#94a3b8',
              fontSize: '12px',
            }}>
              {agendaUnlocked
                ? '✓ Agenda Phase unlocked for future rounds'
                : 'Check this when a player controls Mecatol Rex and claims the Custodians token'}
            </div>
          </div>
        </label>
      </div>

      {/* Phase transition buttons */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}>
        {agendaUnlocked ? (
          <button
            onClick={onProceedToAgenda}
            style={{
              width: '100%',
              backgroundColor: '#8b5cf6',
              color: 'white',
              border: '2px solid #8b5cf6',
              borderRadius: '8px',
              padding: '16px',
              fontSize: '18px',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 0 20px rgba(139, 92, 246, 0.3)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#7c3aed';
              e.currentTarget.style.boxShadow = '0 0 30px rgba(139, 92, 246, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#8b5cf6';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(139, 92, 246, 0.3)';
            }}
          >
            Proceed to Agenda Phase →
          </button>
        ) : (
          <button
            onClick={onNextRound}
            style={{
              width: '100%',
              backgroundColor: '#10b981',
              color: 'white',
              border: '2px solid #10b981',
              borderRadius: '8px',
              padding: '16px',
              fontSize: '18px',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 0 20px rgba(16, 185, 129, 0.3)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#059669';
              e.currentTarget.style.boxShadow = '0 0 30px rgba(16, 185, 129, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#10b981';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.3)';
            }}
          >
            ✓ Complete Status Phase & Start Next Round →
          </button>
        )}
      </div>
    </div>
  );
}
