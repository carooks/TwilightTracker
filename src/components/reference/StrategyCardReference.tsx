import { cardText, STRATEGY_CARDS } from '../../data/strategyCards';

interface Holder {
  name: string;
  color: string;
}

interface StrategyCardReferenceProps {
  /** Who holds each card this round, by card number. */
  holders?: Record<number, Holder[]>;
  thundersEdge: boolean;
  /** Host only: switch between the Thunder's Edge and original Construction/Warfare. */
  onToggleThundersEdge?: (next: boolean) => void;
  /** Show only these card numbers (e.g. the player's own). */
  only?: number[];
  compact?: boolean;
}

export function StrategyCardReference({ holders = {}, thundersEdge, onToggleThundersEdge, only, compact }: StrategyCardReferenceProps) {
  const cards = only ? STRATEGY_CARDS.filter((c) => only.includes(c.number)) : STRATEGY_CARDS;
  return (
    <div>
      {onToggleThundersEdge && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: '#94a3b8', fontSize: 13, marginBottom: 10 }}>
          <input type="checkbox" checked={thundersEdge} onChange={(e) => onToggleThundersEdge(e.target.checked)} />
          Use the Thunder's Edge Construction and Warfare cards
        </label>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 10,
        }}
      >
        {cards.map((card) => {
          const text = cardText(card, thundersEdge);
          const held = holders[card.number] ?? [];
          return (
            <section
              key={card.number}
              aria-label={`${card.number} ${card.name}`}
              style={{
                border: `1px solid ${card.color}`,
                borderLeft: `4px solid ${card.color}`,
                borderRadius: 8,
                padding: '10px 12px',
                background: 'rgba(15, 23, 42, 0.8)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                <span style={{ color: card.color, fontWeight: 700, fontSize: 18 }}>{card.number}</span>
                <span style={{ color: '#f1f5f9', fontWeight: 600, letterSpacing: '0.04em' }}>{card.name}</span>
                {thundersEdge && card.thundersEdge && (
                  <span style={{ color: '#64748b', fontSize: 11 }}>Thunder's Edge</span>
                )}
                <span style={{ flex: 1 }} />
                {held.map((h) => (
                  <span key={h.name} style={{ color: h.color, fontSize: 12, fontWeight: 600 }}>
                    {h.name}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.45 }}>
                <div style={{ color: '#fbbf24', fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Primary</div>
                <ul style={{ margin: '2px 0 6px', paddingLeft: 18 }}>
                  {text.primary.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <div style={{ color: '#5eead4', fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Secondary</div>
                <ul style={{ margin: '2px 0 0', paddingLeft: 18 }}>
                  {text.secondary.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
