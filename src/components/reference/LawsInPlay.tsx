import type { Agenda } from '../../types';
import { findAgendaCard, lawsInPlay, resolvedText } from '../../lib/agendas';

interface LawsInPlayProps {
  agendas: Agenda[];
  /** Host only. */
  onRepeal?: (agendaId: string) => void;
  /** Hide the panel when no laws are in play. */
  hideWhenEmpty?: boolean;
}

export function LawsInPlay({ agendas, onRepeal, hideWhenEmpty }: LawsInPlayProps) {
  const laws = lawsInPlay(agendas);
  if (hideWhenEmpty && laws.length === 0) return null;
  return (
    <section className="ns-panel" aria-label="Laws in play" style={{ padding: '12px 16px', marginBottom: 16, borderColor: '#8b5cf6' }}>
      <h3 style={{ margin: '0 0 8px', color: '#a78bfa', fontSize: 16 }}>Laws in play ({laws.length})</h3>
      {laws.length === 0 && <p style={{ color: '#94a3b8', margin: 0, fontSize: 13 }}>No laws yet.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {laws.map((law) => {
          const card = findAgendaCard(law.title);
          const text = resolvedText(card, law.outcome) || law.result;
          return (
            <details key={law.id} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 6, padding: '8px 10px' }}>
              <summary style={{ cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', listStyle: 'none' }}>
                <span style={{ color: '#f1f5f9', fontWeight: 600 }}>{law.title}</span>
                {law.elected && <span style={{ color: '#fbbf24', fontSize: 13 }}>→ {law.elected}</span>}
                <span style={{ color: '#64748b', fontSize: 12 }}>round {law.roundNumber}</span>
                <span style={{ flex: 1 }} />
                {onRepeal && (
                  <button
                    type="button"
                    className="ns-button ns-button--ghost"
                    style={{ padding: '2px 10px', fontSize: 12 }}
                    onClick={(e) => {
                      e.preventDefault();
                      onRepeal(law.id);
                    }}
                  >
                    Repeal
                  </button>
                )}
              </summary>
              {text && <p style={{ color: '#cbd5e1', fontSize: 13, margin: '8px 0 0', whiteSpace: 'pre-line' }}>{text}</p>}
              {card?.notes && <p style={{ color: '#94a3b8', fontSize: 12, margin: '6px 0 0', whiteSpace: 'pre-line' }}>{card.notes}</p>}
            </details>
          );
        })}
      </div>
    </section>
  );
}
