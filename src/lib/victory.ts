import type { GameState, Player } from '../types';
import { strategyCardFromLabel } from '../data/strategyCards';

export const DEFAULT_VP_TARGET = 10;

export function vpTarget(state: Pick<GameState, 'vpTarget'>): number {
  return state.vpTarget && state.vpTarget > 0 ? state.vpTarget : DEFAULT_VP_TARGET;
}

/**
 * Players at or over the target, best first. On a tie the rules give the win to the player
 * earliest in initiative order (lowest strategy card), so that breaks ties here too.
 */
export function playersAtTarget(state: Pick<GameState, 'players' | 'vpTarget'>): Player[] {
  const target = vpTarget(state);
  const initiative = (p: Player) => strategyCardFromLabel(p.strategyCard)?.number ?? 99;
  return state.players
    .filter((p) => p.victoryPoints >= target)
    .sort((a, b) => b.victoryPoints - a.victoryPoints || initiative(a) - initiative(b));
}
