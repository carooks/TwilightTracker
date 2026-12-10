import { strategyCardFromLabel } from '../data/strategyCards';

/** Group players by the number of the strategy card they hold. */
export function holdersByCard(players: { name: string; color: string; strategyCard?: string }[]) {
  const out: Record<number, { name: string; color: string }[]> = {};
  for (const p of players) {
    const card = strategyCardFromLabel(p.strategyCard);
    if (card) (out[card.number] ??= []).push({ name: p.name, color: p.color });
  }
  return out;
}
