import { useState } from 'react';
import type { Agenda, Player } from '../types';
import { AGENDA_CARDS, findAgendaCard } from '../lib/agendas';
import { LawsInPlay } from './reference/LawsInPlay';

export interface NewAgendaInput {
  title: string;
  type: Agenda['type'];
  result: string;
  outcome?: Agenda['outcome'];
  elected?: string;
}

interface AgendaPhasePanelProps {
  currentRound: number;
  agendas: Agenda[];
  players: Player[];
  onAddAgenda: (agenda: NewAgendaInput) => void;
  onRepealLaw: (agendaId: string) => void;
  onEndAgendaPhase: () => void;
}

const fieldStyle = {
  backgroundColor: '#0f172a',
  color: '#f1f5f9',
  border: '2px solid #334155',
  borderRadius: '6px',
  padding: '8px 12px',
  fontSize: '16px',
} as const;

export function AgendaPhasePanel({ currentRound, agendas, players, onAddAgenda, onRepealLaw, onEndAgendaPhase }: AgendaPhasePanelProps) {
  const [title, setTitle] = useState('');
  const [customType, setCustomType] = useState<Agenda['type']>('Law');
  const [outcome, setOutcome] = useState<Agenda['outcome'] | null>(null);
  const [elected, setElected] = useState('');
  const [notes, setNotes] = useState('');

  const card = findAgendaCard(title);
  const isElect = !!card?.elect;
  const electsPlayer = card?.elect.toLowerCase() === 'player';
  const canRecord = title.trim() && (!card || (isElect ? elected.trim() : outcome));

  const reset = () => {
    setTitle('');
    setOutcome(null);
    setElected('');
    setNotes('');
  };

  const record = () => {
    if (!canRecord) return;
    const finalOutcome: Agenda['outcome'] | undefined = card ? (isElect ? 'elected' : outcome ?? undefined) : outcome ?? undefined;
    const parts = [
      finalOutcome === 'against' ? 'Against' : finalOutcome === 'for' ? 'For' : finalOutcome === 'elected' ? `Elected: ${elected.trim()}` : '',
      notes.trim(),
    ].filter(Boolean);
    onAddAgenda({
      title: card?.name ?? title.trim(),
      type: card?.type ?? customType,
      result: parts.join('. '),
      outcome: finalOutcome,
      elected: finalOutcome === 'elected' ? elected.trim() : undefined,
    });
    reset();
  };

  const currentRoundAgendas = agendas.filter((a) => a.roundNumber === currentRound);

  const outcomeButton = (value: 'for' | 'against', label: string) => (
    <button
      type="button"
      aria-pressed={outcome === value}
      onClick={() => setOutcome(value)}
      style={{
        flex: 1,
        padding: '10px',
        borderRadius: 6,
        border: `2px solid ${outcome === value ? (value === 'for' ? '#10b981' : '#ef4444') : '#334155'}`,
        background: outcome === value ? (value === 'for' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)') : '#0f172a',
        color: '#f1f5f9',
        fontWeight: 600,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ backgroundColor: '#0f172a', border: '2px solid #8b5cf6', borderRadius: '12px', padding: '24px', marginBottom: '24px' }}>
      <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#8b5cf6', marginBottom: '16px', textAlign: 'center' }}>
        🏛️ Agenda Phase
      </h2>

      <LawsInPlay agendas={agendas} onRepeal={onRepealLaw} />

      <div style={{ backgroundColor: '#1e293b', padding: '16px', borderRadius: '8px', marginBottom: '16px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#f1f5f9', marginBottom: '12px' }}>Record an agenda</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            list="agenda-cards"
            placeholder="Agenda name, e.g. Minister of War"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setOutcome(null);
              setElected('');
            }}
            style={fieldStyle}
            aria-label="Agenda name"
          />
          <datalist id="agenda-cards">
            {AGENDA_CARDS.map((a) => (
              <option key={a.id} value={a.name}>
                {a.type}
              </option>
            ))}
          </datalist>

          {card && (
            <div style={{ background: '#0f172a', border: '1px solid #4c1d95', borderRadius: 6, padding: '10px 12px', fontSize: 13, color: '#cbd5e1', lineHeight: 1.45 }}>
              <div style={{ color: '#a78bfa', fontWeight: 600, marginBottom: 4 }}>
                {card.type}
                {card.elect ? ` · Elect ${card.elect}` : ''}
              </div>
              <p style={{ margin: '0 0 6px', whiteSpace: 'pre-line' }}>
                <strong style={{ color: '#10b981' }}>{card.elect ? 'Effect: ' : 'For: '}</strong>
                {card.for}
              </p>
              {card.against && (
                <p style={{ margin: '0 0 6px', whiteSpace: 'pre-line' }}>
                  <strong style={{ color: '#ef4444' }}>Against: </strong>
                  {card.against}
                </p>
              )}
              {card.notes && <p style={{ margin: 0, color: '#94a3b8', fontSize: 12, whiteSpace: 'pre-line' }}>{card.notes}</p>}
            </div>
          )}

          {card && !isElect && (
            <div style={{ display: 'flex', gap: 8 }}>
              {outcomeButton('for', 'For passed')}
              {outcomeButton('against', 'Against won')}
            </div>
          )}

          {card && isElect && (
            electsPlayer ? (
              <select value={elected} onChange={(e) => setElected(e.target.value)} style={fieldStyle} aria-label="Elected player">
                <option value="">Elected player...</option>
                {players.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.faction})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder={`Elected ${card.elect.toLowerCase()}`}
                value={elected}
                onChange={(e) => setElected(e.target.value)}
                style={fieldStyle}
                aria-label="Elected target"
              />
            )
          )}

          {!card && title.trim() && (
            <select value={customType} onChange={(e) => setCustomType(e.target.value as Agenda['type'])} style={fieldStyle} aria-label="Agenda type">
              <option value="Law">Law</option>
              <option value="Directive">Directive</option>
              <option value="Other">Other</option>
            </select>
          )}

          <textarea
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            style={{ ...fieldStyle, resize: 'vertical' }}
          />

          <button
            type="button"
            onClick={record}
            disabled={!canRecord}
            style={{
              backgroundColor: canRecord ? '#8b5cf6' : '#334155',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              padding: '10px 16px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: canRecord ? 'pointer' : 'not-allowed',
            }}
          >
            Record agenda
          </button>
        </div>
      </div>

      {currentRoundAgendas.length > 0 && (
        <div style={{ backgroundColor: '#1e293b', padding: '16px', borderRadius: '8px', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#f1f5f9', marginBottom: '12px' }}>Resolved this round</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {currentRoundAgendas.map((agenda) => (
              <div key={agenda.id} style={{ backgroundColor: '#0f172a', padding: '12px', borderRadius: '6px', border: '1px solid #334155' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: '#f1f5f9', fontWeight: 600, fontSize: '14px' }}>{agenda.title}</span>
                  <span style={{ color: '#8b5cf6', fontSize: '12px', backgroundColor: '#1e293b', padding: '2px 8px', borderRadius: '4px' }}>
                    {agenda.type}
                  </span>
                </div>
                {agenda.result && <p style={{ color: '#94a3b8', fontSize: '12px', marginTop: '4px' }}>{agenda.result}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={onEndAgendaPhase}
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
      >
        ✓ Complete Agenda Phase & Start Round {currentRound + 1} →
      </button>
    </div>
  );
}
