import type { Agenda } from '../types';
import data from '../data/agendas.json';

export interface AgendaCard {
  id: string;
  name: string;
  type: 'Law' | 'Directive';
  /** What gets elected ("Player", "Planet", "Strategy Card"...); empty for For/Against agendas. */
  elect: string;
  for: string;
  against: string;
  notes: string;
}

export const AGENDA_CARDS: AgendaCard[] = (data as { agendas: AgendaCard[] }).agendas;

export function findAgendaCard(name: string): AgendaCard | undefined {
  const key = name.trim().toLowerCase();
  return key ? AGENDA_CARDS.find((a) => a.name.toLowerCase() === key) : undefined;
}

/**
 * Laws still in effect: passed (or elected) and not repealed. A law voted down is discarded.
 * Older saves have no outcome, so their laws are assumed to have passed.
 */
export function lawsInPlay(agendas: Agenda[]): Agenda[] {
  return agendas.filter((a) => a.type === 'Law' && a.outcome !== 'against' && a.repealedRound === undefined);
}

/** The text that is now in effect for a resolved agenda. */
export function resolvedText(card: AgendaCard | undefined, outcome: Agenda['outcome']): string {
  if (!card) return '';
  if (outcome === 'against') return card.against;
  return card.for;
}
