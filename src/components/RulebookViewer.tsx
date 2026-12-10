import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { findRule, loadRules, RULE_SOURCE_LABELS, searchRules, type RuleEntry, type RuleSource } from '../lib/rules';
import { factionColor, searchFactions, SOURCE_LABELS, useFactions, type FactionInfo } from '../lib/factions';
import { FactionDetails } from './factions/FactionCard';

interface RulebookViewerProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'rules' | 'factions' | 'documents';

const QUICK_TOPICS = [
  'Tactical Action',
  'Movement',
  'Space Combat',
  'Invasion',
  'Ground Combat',
  'Producing Units',
  'Strategy Card',
  'Status Phase',
  'Agenda Phase',
  'Objective Cards',
  'Technology',
  'Transactions',
];

const DOCUMENTS = [
  { label: 'Rules Reference (PDF)', path: '/ti-rules.pdf' },
  { label: 'Discordant Stars clarifications (PDF)', path: '/rules-clarifications.pdf' },
  { label: 'Discordant Stars faction guide (Word)', path: '/discordant-stars.docx' },
];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Wrap each search word in <mark> so a long topic shows where the match is. */
function highlight(text: string, query: string): ReactNode {
  const words = query.trim().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return text;
  const re = new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'gi');
  return text.split(re).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} style={{ background: 'rgba(250, 204, 21, 0.35)', color: 'inherit', borderRadius: 2 }}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function RuleBody({ rule, query, onOpen }: { rule: RuleEntry; query: string; onOpen: (title: string) => void }) {
  return (
    <article>
      <div className="hud-label" style={{ color: 'var(--ns-accent-cyan)', fontSize: 12, marginBottom: 4 }}>
        {RULE_SOURCE_LABELS[rule.source]}
        {rule.number ? ` · ${rule.number}` : ''}
      </div>
      <h3 style={{ margin: '0 0 12px', color: '#fbbf24', fontSize: 22 }}>{rule.title}</h3>
      {rule.text.split('\n').map((line, i) => {
        const isSub = /^\d+\.\d+/.test(line);
        const isBullet = line.startsWith('•');
        return (
          <p
            key={i}
            style={{
              margin: '0 0 8px',
              paddingLeft: isBullet ? 28 : isSub ? 0 : 0,
              color: '#d1d5db',
              lineHeight: 1.55,
              fontSize: 15,
            }}
          >
            {isSub ? (
              <>
                <strong style={{ color: '#5eead4', marginRight: 6 }}>{line.match(/^\d+\.\d+/)![0]}</strong>
                {highlight(line.replace(/^\d+\.\d+\s*/, ''), query)}
              </>
            ) : (
              highlight(line, query)
            )}
          </p>
        );
      })}
      {rule.related.length > 0 && (
        <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ color: '#9ca3af', fontSize: 13 }}>Related:</span>
          {rule.related.map((r) => (
            <button key={r} type="button" className="ns-button ns-button--ghost" style={{ padding: '4px 10px', fontSize: 13 }} onClick={() => onOpen(r)}>
              {r}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function RulebookViewer({ isOpen, onClose }: RulebookViewerProps) {
  const [tab, setTab] = useState<Tab>('rules');
  const [query, setQuery] = useState('');
  const [rules, setRules] = useState<RuleEntry[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedFaction, setSelectedFaction] = useState<string | null>(null);
  const [sources, setSources] = useState<RuleSource[]>(['rr', 'te', 'ds']);
  const [loadError, setLoadError] = useState(false);
  const factions = useFactions();
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || rules) return;
    loadRules()
      .then(setRules)
      .catch(() => setLoadError(true));
  }, [isOpen, rules]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const availableSources = useMemo(
    () => (['rr', 'te', 'ds'] as RuleSource[]).filter((s) => rules?.some((r) => r.source === s)),
    [rules],
  );

  const ruleHits = useMemo(() => {
    if (!rules) return [];
    return searchRules(rules.filter((r) => sources.includes(r.source)), query);
  }, [rules, query, sources]);

  const factionHits = useMemo(() => (factions ? searchFactions(factions, query) : []), [factions, query]);

  const selectedRule = rules?.find((r) => r.id === selectedId) ?? null;
  const faction: FactionInfo | undefined = factions?.find((f) => f.id === selectedFaction);

  const openRule = (id: string) => {
    setSelectedId(id);
    requestAnimationFrame(() => detailRef.current?.scrollTo({ top: 0 }));
  };

  const openRelated = (title: string) => {
    const hit = rules && findRule(rules, title);
    if (hit) openRule(hit.id);
  };

  if (!isOpen) return null;

  const showingDetail = (tab === 'rules' && selectedRule) || (tab === 'factions' && faction);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rules reference"
      className="rulebook"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 8, 18, 0.97)',
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        padding: 'calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom))',
        gap: 12,
      }}
    >
      <div className="ns-panel" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <h2 style={{ margin: 0, color: '#fbbf24', fontSize: 20, flex: '1 1 auto' }}>Rules reference</h2>
        <button type="button" className="ns-button ns-button--danger" onClick={onClose} style={{ order: 2 }}>
          Close
        </button>
        <input
          type="search"
          className="ns-input rulebook__search"
          autoFocus
          placeholder={tab === 'factions' ? 'Search factions' : 'Search rules, e.g. retreat, 49.3'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ fontSize: 16, padding: '8px 12px' }}
        />
        <div className="hud-tabs" role="tablist" style={{ flexBasis: '100%', display: 'flex', gap: 6, order: 4 }}>
          {(
            [
              ['rules', 'Rules'],
              ['factions', 'Factions'],
              ['documents', 'Documents'],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`hud-tab${tab === key ? ' hud-tab--active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'documents' && (
        <div className="ns-panel" style={{ padding: 20, overflowY: 'auto' }}>
          <p style={{ color: '#9ca3af', marginTop: 0 }}>The original files, for anything the search doesn't cover.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {DOCUMENTS.map((d) => (
              <a key={d.path} href={d.path} target="_blank" rel="noreferrer" className="ns-button" style={{ textAlign: 'left' }}>
                {d.label}
              </a>
            ))}
          </div>
        </div>
      )}

      {tab !== 'documents' && (
        <div className={`rulebook__body${showingDetail ? ' rulebook__body--detail' : ''}`}>
          {/* List */}
          <div className="ns-panel rulebook__list" style={{ padding: 0, overflowY: 'auto' }}>
            {tab === 'rules' && (
              <>
                {availableSources.length > 1 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 12px 0' }}>
                    {availableSources.map((s) => {
                      const on = sources.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setSources((prev) => (on ? prev.filter((x) => x !== s) : [...prev, s]))}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            border: `1px solid ${on ? '#14b8a6' : '#334155'}`,
                            background: on ? 'rgba(20, 184, 166, 0.15)' : 'transparent',
                            color: on ? '#5eead4' : '#94a3b8',
                            fontSize: 12,
                            cursor: 'pointer',
                          }}
                        >
                          {RULE_SOURCE_LABELS[s]}
                        </button>
                      );
                    })}
                  </div>
                )}
                {!query && rules && (
                  <div style={{ padding: '10px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {QUICK_TOPICS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => openRelated(t)}
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                          background: '#111827',
                          color: '#06b6d4',
                          border: '1px solid #374151',
                          borderRadius: 4,
                          cursor: 'pointer',
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                {loadError && <p style={{ padding: 12, color: '#f87171' }}>Couldn't load the rules. Check your connection and reopen.</p>}
                {!rules && !loadError && <p style={{ padding: 12, color: '#9ca3af' }}>Loading rules...</p>}
                {rules && ruleHits.length === 0 && <p style={{ padding: 12, color: '#9ca3af' }}>No rules match "{query}".</p>}
                <ul style={{ listStyle: 'none', margin: 0, padding: '4px 0' }}>
                  {ruleHits.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => openRule(r.id)}
                        aria-current={r.id === selectedId}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 12px',
                          background: r.id === selectedId ? 'rgba(34, 211, 238, 0.12)' : 'transparent',
                          border: 'none',
                          borderLeft: `3px solid ${r.id === selectedId ? '#22d3ee' : 'transparent'}`,
                          color: '#e5e7eb',
                          cursor: 'pointer',
                          fontSize: 14,
                        }}
                      >
                        {r.number && <span style={{ color: '#64748b', marginRight: 8, fontSize: 12 }}>{r.number}</span>}
                        {r.title}
                        {r.source !== 'rr' && (
                          <span style={{ color: '#64748b', fontSize: 11, marginLeft: 8 }}>{RULE_SOURCE_LABELS[r.source]}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {tab === 'factions' && (
              <ul style={{ listStyle: 'none', margin: 0, padding: '4px 0' }}>
                {!factions && <li style={{ padding: 12, color: '#9ca3af' }}>Loading factions...</li>}
                {factionHits.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFaction(f.id);
                        requestAnimationFrame(() => detailRef.current?.scrollTo({ top: 0 }));
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '8px 12px',
                        background: f.id === selectedFaction ? 'rgba(34, 211, 238, 0.12)' : 'transparent',
                        border: 'none',
                        borderLeft: `3px solid ${f.id === selectedFaction ? factionColor(f.name) : 'transparent'}`,
                        color: '#e5e7eb',
                        cursor: 'pointer',
                        fontSize: 14,
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: factionColor(f.name), flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{f.name}</span>
                      <span style={{ color: '#64748b', fontSize: 11 }}>{SOURCE_LABELS[f.source]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Detail */}
          <div ref={detailRef} className="ns-panel rulebook__detail" style={{ padding: 20, overflowY: 'auto' }}>
            {showingDetail && (
              <button
                type="button"
                className="ns-button ns-button--ghost rulebook__back"
                onClick={() => (tab === 'rules' ? setSelectedId(null) : setSelectedFaction(null))}
                style={{ marginBottom: 12 }}
              >
                Back to list
              </button>
            )}
            {tab === 'rules' &&
              (selectedRule ? (
                <RuleBody rule={selectedRule} query={query} onOpen={openRelated} />
              ) : (
                <p style={{ color: '#9ca3af' }}>
                  Pick a topic, or search. Searching "49.3" jumps to that rule, and every word you type has to match.
                </p>
              ))}
            {tab === 'factions' &&
              (faction ? (
                <>
                  <h3 style={{ margin: '0 0 12px', color: factionColor(faction.name), fontSize: 22 }}>{faction.name}</h3>
                  <FactionDetails faction={faction} />
                </>
              ) : (
                <p style={{ color: '#9ca3af' }}>Pick a faction to read its sheet, including every Discordant Stars faction.</p>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
