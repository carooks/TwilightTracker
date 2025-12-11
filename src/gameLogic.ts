// Game logic helpers for Twilight Imperium phase flow

import { GameState, Player } from './types';

/**
 * Check if all players have been assigned strategy cards
 */
export function allStrategyCardsAssigned(players: Player[]): boolean {
  return players.every(p => p.strategyCard && p.strategyCard.trim() !== '');
}

/**
 * Check if all players have passed in the Action Phase
 */
export function allPlayersPassed(players: Player[]): boolean {
  return players.every(p => p.hasPassed);
}

/**
 * Get the index of the next active (non-passed) player in the turn order
 * Returns -1 if all players have passed
 */
export function getNextActivePlayerIndex(state: GameState): number {
  const { turnOrder, players, currentPlayerIndex } = state;
  
  if (turnOrder.length === 0) return 0;
  
  // Start checking from the next player
  for (let i = 1; i <= turnOrder.length; i++) {
    const nextIndex = (currentPlayerIndex + i) % turnOrder.length;
    const playerId = turnOrder[nextIndex];
    const player = players.find(p => p.id === playerId);
    
    if (player && !player.hasPassed) {
      return nextIndex;
    }
  }
  
  // All players have passed
  return -1;
}

/**
 * Check if the game can enter the Agenda Phase
 * Requires both Mecatol Rex taken and Custodians token claimed
 */
export function canEnterAgenda(state: GameState): boolean {
  return state.mecaxTaken && state.custodiansClaimed;
}

/**
 * Reset player pass states for a new Action Phase
 */
export function resetPlayerPasses(players: Player[]): Player[] {
  return players.map(p => ({ ...p, hasPassed: false }));
}

/**
 * Derive turn order from strategy cards
 * Sorts by the numeric value at the start of the strategy card
 * (e.g., "1 - Leadership" -> 1, "8 - Imperial" -> 8)
 */
export function deriveTurnOrder(players: Player[]): string[] {
  return [...players]
    .sort((a, b) => {
      // Extract numeric value from "1 - Leadership" format
      const getCardNumber = (card?: string): number => {
        if (!card) return 999; // Put unassigned at end
        const match = card.match(/^(\d+)/);
        return match ? parseInt(match[1], 10) : 999;
      };
      
      const numA = getCardNumber(a.strategyCard);
      const numB = getCardNumber(b.strategyCard);
      return numA - numB;
    })
    .map(p => p.id);
}
