import { useEffect } from 'react';
import { findFaction, factionColor, SOURCE_LABELS, useFactions, type FactionInfo } from '../../lib/factions';

const SECTIONS: { key: keyof FactionInfo; label: string }[] = [
  { key: 'abilities', label: 'Faction abilities' },
  { key: 'homeSystem', label: 'Home system' },
  { key: 'startingUnits', label: 'Starting units' },
  { key: 'startingTech', label: 'Starting technology' },
  { key: 'factionTech', label: 'Faction technology' },
  { key: 'breakthrough', label: 'Breakthrough' },
  { key: 'flagship', label: 'Flagship' },
  { key: 'mech', label: 'Mech' },
  { key: 'specialUnits', label: 'Special units and components' },
  { key: 'agent', label: 'Agent' },
  { key: 'commander', label: 'Commander' },
  { key: 'hero', label: 'Hero' },
  { key: 'promissoryNote', label: 'Promissory note' },
];

/** Card text is stored as "Title:\nbody". Show the title in bold. */
function CardText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((block, i) => {
        const [first, ...rest] = block.split('\n');
        const isTitle = first.trim().endsWith(':') && rest.length > 0;
        return (
          <p key={i} style={{ margin: '0 0 10px', whiteSpace: 'pre-line', lineHeight: 1.45 }}>
            {isTitle ? (
              <>
                <strong style={{ color: 'var(--ns-text, #e5e7eb)' }}>{first.trim().slice(0, -1)}</strong>
                {'\n'}
                {rest.join('\n')}
              </>
            ) : (
              block
            )}
          </p>
        );
      })}
    </>
  );
}

export function FactionDetails({ faction }: { faction: FactionInfo }) {
  const accent = factionColor(faction.name);
  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px', fontSize: '13px' }}>
        <span className="hud-label" style={{ border: `1px solid ${accent}`, borderRadius: '999px', padding: '2px 10px' }}>
          {SOURCE_LABELS[faction.source]}
        </span>
        {faction.commodities !== undefined && faction.commodities !== '' && (
          <span className="hud-label" style={{ border: '1px solid var(--ns-border-subtle)', borderRadius: '999px', padding: '2px 10px' }}>
            Commodities {faction.commodities}
          </span>
        )}
      </div>
      {SECTIONS.map(({ key, label }) => {
        const value = faction[key];
        if (typeof value !== 'string' || !value.trim()) return null;
        return (
          <details key={key} open={key === 'abilities'} style={{ borderTop: '1px solid var(--ns-border-subtle)', padding: '8px 0' }}>
            <summary style={{ cursor: 'pointer', color: accent, fontWeight: 600, letterSpacing: '0.04em', padding: '4px 0' }}>
              {label}
            </summary>
            <div style={{ color: 'var(--ns-text-muted, #cbd5e1)', fontSize: '14px', paddingTop: '6px' }}>
              <CardText text={value} />
            </div>
          </details>
        );
      })}
      {faction.source === 'te' && (
        <p style={{ color: 'var(--ns-text-muted)', fontSize: '12px', marginTop: '12px' }}>
          Thunder's Edge text is a summary. Check your faction sheet for exact wording.
        </p>
      )}
    </div>
  );
}

interface FactionCardModalProps {
  factionName: string;
  playerName?: string;
  onClose: () => void;
}

/** Full-screen faction reference, opened from the players table or the player screen. */
export function FactionCardModal({ factionName, playerName, onClose }: FactionCardModalProps) {
  const factions = useFactions();
  const faction = factions ? findFaction(factions, factionName) : undefined;
  const accent = factionColor(faction?.name ?? factionName);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${factionName} faction card`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 8, 18, 0.9)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'calc(12px + env(safe-area-inset-top)) 12px 12px',
        zIndex: 10002,
        overflowY: 'auto',
      }}
    >
      <div
        className="ns-panel"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(680px, 100%)', padding: '20px', borderColor: accent, margin: 'auto 0' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '8px' }}>
          <div>
            <h2 style={{ margin: 0, color: accent, fontSize: 'clamp(18px, 5vw, 24px)', lineHeight: 1.2 }}>{faction?.name ?? factionName}</h2>
            {playerName && <div style={{ color: 'var(--ns-text-muted)', fontSize: '13px' }}>{playerName}</div>}
          </div>
          <button className="ns-button ns-button--ghost" onClick={onClose} aria-label="Close faction card">
            Close
          </button>
        </div>
        {!factions && <p style={{ color: 'var(--ns-text-muted)' }}>Loading faction data...</p>}
        {factions && !faction && (
          <p style={{ color: 'var(--ns-text-muted)' }}>
            No reference card for "{factionName}". Pick the faction from the list on the setup screen to get its card.
          </p>
        )}
        {faction && <FactionDetails faction={faction} />}
      </div>
    </div>
  );
}
