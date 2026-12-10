import { useMemo, useState } from 'react';
import { factionColor, searchFactions, SOURCE_LABELS, SOURCE_ORDER, useFactions, type FactionSource } from '../../lib/factions';
import { FactionCardModal } from './FactionCard';

interface FactionGridProps {
  selectedFaction: string | null;
  takenBy: (name: string) => boolean;
  onSelect: (name: string, color: string) => void;
}

/** Tap-to-pick faction grid for the player's phone, with search and expansion filters. */
export function FactionGrid({ selectedFaction, takenBy, onSelect }: FactionGridProps) {
  const factions = useFactions();
  const [query, setQuery] = useState('');
  const [sources, setSources] = useState<FactionSource[]>(['base', 'pok', 'te']);
  const [cardFor, setCardFor] = useState<string | null>(null);

  const visible = useMemo(() => {
    if (!factions) return [];
    const hits = searchFactions(factions, query);
    // A search looks through every expansion; otherwise the filter chips decide.
    return query.trim() ? hits : hits.filter((f) => sources.includes(f.source));
  }, [factions, query, sources]);

  const toggleSource = (s: FactionSource) =>
    setSources((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  if (!factions) {
    return <p style={{ color: '#64748b', textAlign: 'center' }}>Loading factions...</p>;
  }

  return (
    <div style={{ paddingBottom: selectedFaction ? '140px' : 0 }}>
      <input
        type="search"
        className="ns-input"
        placeholder="Search factions"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ width: '100%', fontSize: '16px', padding: '10px 12px', marginBottom: '10px' }}
      />
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
        {SOURCE_ORDER.map((s) => {
          const on = sources.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggleSource(s)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: `1px solid ${on ? '#14b8a6' : '#334155'}`,
                background: on ? 'rgba(20, 184, 166, 0.15)' : 'transparent',
                color: on ? '#5eead4' : '#94a3b8',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {SOURCE_LABELS[s]}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
        {visible.map((faction) => {
          const color = factionColor(faction.name);
          const isSelected = selectedFaction === faction.name;
          const isTaken = takenBy(faction.name);
          return (
            <div key={faction.id} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => !isTaken && onSelect(faction.name, color)}
                disabled={isTaken}
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: isSelected ? '#111827' : '#0b1020',
                  border: `3px solid ${isSelected ? color : '#334155'}`,
                  borderRadius: '12px',
                  padding: '16px 12px 30px',
                  cursor: isTaken ? 'not-allowed' : 'pointer',
                  opacity: isTaken ? 0.4 : 1,
                  textAlign: 'center',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: color,
                    margin: '0 auto 8px',
                    border: '2px solid #fff',
                  }}
                />
                <div style={{ color: isSelected ? color : '#f1f5f9', fontSize: '13px', fontWeight: isSelected ? 600 : 400, lineHeight: 1.3 }}>
                  {faction.name}
                </div>
                {isTaken && <div style={{ color: '#64748b', fontSize: '10px', marginTop: '4px' }}>Taken</div>}
              </button>
              <button
                type="button"
                onClick={() => setCardFor(faction.name)}
                aria-label={`Read the ${faction.name} faction card`}
                style={{
                  position: 'absolute',
                  bottom: '6px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#5eead4',
                  fontSize: '11px',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
              >
                Card
              </button>
            </div>
          );
        })}
      </div>
      {visible.length === 0 && <p style={{ color: '#64748b', textAlign: 'center' }}>No factions match.</p>}

      {cardFor && <FactionCardModal factionName={cardFor} onClose={() => setCardFor(null)} />}
    </div>
  );
}
