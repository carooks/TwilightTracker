export interface ActionLogEntry {
  action: string;
  timestamp: number;
}

export interface ActionLogTabProps {
  history: ActionLogEntry[];
}

export function ActionLogTab({
  history,
}: ActionLogTabProps) {
  return (
    <>
        <div className="ns-panel">
          <div className="hud-label" style={{ marginBottom: '10px' }}>
            // Action Log
          </div>
          <h3
            style={{
              marginTop: 0,
              marginBottom: '14px',
              fontFamily: 'var(--ns-font-mono)',
              color: 'var(--ns-accent-cyan)',
              letterSpacing: '0.14em',
              fontSize: '1rem',
            }}
          >
            Session History
          </h3>
          {history.length === 0 ? (
            <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
              No actions yet.
            </div>
          ) : (
            <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
              {history
                .slice()
                .reverse()
                .map((item, idx) => (
                  <div
                    key={`${item.timestamp}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--ns-border-subtle)',
                    }}
                  >
                    <div style={{ color: 'var(--ns-text-main)' }}>{item.action}</div>
                    <div
                      style={{
                        color: 'var(--ns-text-muted)',
                        fontFamily: 'var(--ns-font-mono)',
                        fontSize: '0.8rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
    </>
  );
}
