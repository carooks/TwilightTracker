import { describe, expect, it } from 'vitest';
import { AGENDA_CARDS, findAgendaCard, lawsInPlay, resolvedText } from '../lib/agendas';
import { cardText, STRATEGY_CARDS, strategyCardFromLabel } from '../data/strategyCards';
import { holdersByCard } from '../lib/strategyHolders';
import type { Agenda } from '../types';

const agenda = (over: Partial<Agenda>): Agenda => ({
  id: Math.random().toString(),
  roundNumber: 1,
  title: 'Fleet Regulations',
  type: 'Law',
  result: '',
  timestamp: 0,
  ...over,
});

describe('agenda cards', () => {
  it('has the 50-card PoK agenda deck without the cards PoK removed', () => {
    expect(AGENDA_CARDS).toHaveLength(50);
    expect(AGENDA_CARDS.some((a) => /Removed/.test(a.name))).toBe(false);
    expect(new Set(AGENDA_CARDS.map((a) => a.name)).size).toBe(50);
  });

  it('finds a card regardless of case', () => {
    expect(findAgendaCard('minister of war')?.elect).toBe('Player');
    expect(findAgendaCard('nope')).toBeUndefined();
  });

  it('shows the Against text when Against won', () => {
    const card = findAgendaCard('Articles of War')!;
    expect(resolvedText(card, 'against')).toBe(card.against);
    expect(resolvedText(card, 'for')).toBe(card.for);
  });
});

describe('lawsInPlay', () => {
  it('keeps passed and elected laws, drops directives, defeated and repealed laws', () => {
    const laws = lawsInPlay([
      agenda({ id: 'a', outcome: 'for' }),
      agenda({ id: 'b', outcome: 'elected', title: 'Minister of War' }),
      agenda({ id: 'c', outcome: 'against' }),
      agenda({ id: 'd', outcome: 'for', repealedRound: 3 }),
      agenda({ id: 'e', type: 'Directive', outcome: 'for' }),
      agenda({ id: 'f' }), // an older save with no outcome
    ]);
    expect(laws.map((l) => l.id)).toEqual(['a', 'b', 'f']);
  });
});

describe('strategy cards', () => {
  it('reads the label the tracker stores', () => {
    expect(strategyCardFromLabel('4 - Construction')?.name).toBe('Construction');
    expect(strategyCardFromLabel('')).toBeUndefined();
  });

  it("switches Construction and Warfare to the Thunder's Edge text", () => {
    const warfare = STRATEGY_CARDS.find((c) => c.name === 'Warfare')!;
    expect(cardText(warfare, true).primary[0]).toMatch(/tactical action/);
    expect(cardText(warfare, false).primary[0]).toMatch(/Remove 1 of your command tokens/);
    const trade = STRATEGY_CARDS.find((c) => c.name === 'Trade')!;
    expect(cardText(trade, true)).toBe(trade);
  });

  it('groups holders by card, including two cards for one player', () => {
    const holders = holdersByCard([
      { name: 'A', color: '#fff', strategyCard: '1 - Leadership' },
      { name: 'B', color: '#000', strategyCard: '8 - Imperial' },
      { name: 'C', color: '#111' },
    ]);
    expect(Object.keys(holders)).toEqual(['1', '8']);
  });
});
