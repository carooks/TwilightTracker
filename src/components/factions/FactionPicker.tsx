import { useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  factionColor,
  findFaction,
  searchFactions,
  SOURCE_LABELS,
  SOURCE_ORDER,
  useFactions,
  type FactionSource,
} from '../../lib/factions';
import { FactionCardModal } from './FactionCard';

interface FactionPickerProps {
  value: string;
  onChange: (name: string) => void;
  /** Names already used by other players; shown but not selectable. */
  taken?: string[];
  invalid?: boolean;
  inputStyle?: CSSProperties;
  placeholder?: string;
}

const DEFAULT_SOURCES: FactionSource[] = ['base', 'pok', 'te'];

/**
 * Type-to-search faction field. Suggestions are grouped by expansion. Typing a name that
 * is not in the list still works, so house-rule or homebrew factions are fine.
 */
export function FactionPicker({ value, onChange, taken = [], invalid, inputStyle, placeholder }: FactionPickerProps) {
  const factions = useFactions();
  const [open, setOpen] = useState(false);
  const [showDs, setShowDs] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [cardFor, setCardFor] = useState<string | null>(null);
  const listId = useId();
  const blurTimer = useRef<number | undefined>(undefined);

  const takenKeys = useMemo(() => new Set(taken.filter(Boolean).map((t) => t.toLowerCase())), [taken]);
  const matched = factions ? findFaction(factions, value) : undefined;
  const isExactPick = !!matched && matched.name === value;

  const options = useMemo(() => {
    if (!factions) return [];
    // While the box shows a finished pick, list everything so the player can switch.
    const query = isExactPick ? '' : value;
    const hits = searchFactions(factions, query);
    const sources = showDs || query.trim() ? SOURCE_ORDER : DEFAULT_SOURCES;
    return SOURCE_ORDER.filter((s) => sources.includes(s)).flatMap((source) =>
      hits.filter((f) => f.source === source),
    );
  }, [factions, value, isExactPick, showDs]);

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' && open && options[highlight]) {
      e.preventDefault();
      const f = options[highlight];
      if (!takenKeys.has(f.name.toLowerCase())) choose(f.name);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  let lastSource: FactionSource | null = null;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', gap: '6px' }}>
        <input
          type="text"
          className="ns-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={invalid}
          value={value}
          placeholder={placeholder ?? 'Search factions, e.g. Xxcha'}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setHighlight(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            blurTimer.current = window.setTimeout(() => setOpen(false), 150);
          }}
          onKeyDown={onKeyDown}
          style={{ ...inputStyle, flex: 1, minWidth: 0 }}
        />
        {matched && (
          <button
            type="button"
            className="ns-button ns-button--ghost"
            onClick={() => setCardFor(matched.name)}
            title="Show faction card"
            aria-label={`Show ${matched.name} faction card`}
            style={{ padding: '0 12px', whiteSpace: 'nowrap' }}
          >
            Card
          </button>
        )}
      </div>

      {open && factions && (
        <div
          id={listId}
          role="listbox"
          onMouseDown={(e) => {
            // Keep focus in the input so the list does not close before the click lands.
            e.preventDefault();
            window.clearTimeout(blurTimer.current);
          }}
          style={{
            position: 'absolute',
            zIndex: 50,
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            maxHeight: '280px',
            overflowY: 'auto',
            background: 'var(--ns-bg-panel, #0b1020)',
            border: '1px solid var(--ns-border-bright, #334155)',
            borderRadius: '8px',
            boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
          }}
        >
          {options.length === 0 && (
            <div style={{ padding: '10px 12px', color: 'var(--ns-text-muted)', fontSize: '13px' }}>
              No match. "{value}" will be saved as typed.
            </div>
          )}
          {options.map((f, i) => {
            const header = f.source !== lastSource ? SOURCE_LABELS[f.source] : null;
            lastSource = f.source;
            const isTaken = takenKeys.has(f.name.toLowerCase()) && f.name !== value;
            return (
              <div key={f.id}>
                {header && (
                  <div
                    className="hud-label"
                    style={{ padding: '8px 12px 4px', fontSize: '11px', color: 'var(--ns-accent-cyan)', letterSpacing: '0.08em' }}
                  >
                    {header}
                  </div>
                )}
                <div
                  role="option"
                  aria-selected={f.name === value}
                  aria-disabled={isTaken}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => !isTaken && choose(f.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 12px',
                    cursor: isTaken ? 'not-allowed' : 'pointer',
                    opacity: isTaken ? 0.4 : 1,
                    background: i === highlight ? 'rgba(34, 211, 238, 0.12)' : 'transparent',
                    color: '#e5e7eb',
                    fontSize: '15px',
                  }}
                >
                  <span
                    aria-hidden
                    style={{ width: 10, height: 10, borderRadius: '50%', background: factionColor(f.name), flexShrink: 0 }}
                  />
                  <span style={{ flex: 1 }}>{f.name}</span>
                  {isTaken && <span style={{ fontSize: '11px', color: 'var(--ns-text-muted)' }}>Taken</span>}
                </div>
              </div>
            );
          })}
          {!showDs && (isExactPick || !value.trim()) && (
            <button
              type="button"
              onClick={() => setShowDs(true)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: 'transparent',
                border: 'none',
                borderTop: '1px solid var(--ns-border-subtle, #1f2937)',
                color: 'var(--ns-accent-cyan)',
                cursor: 'pointer',
                textAlign: 'left',
                fontSize: '13px',
              }}
            >
              Show Discordant Stars factions
            </button>
          )}
        </div>
      )}

      {cardFor && <FactionCardModal factionName={cardFor} onClose={() => setCardFor(null)} />}
    </div>
  );
}
