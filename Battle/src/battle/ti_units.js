// Twilight Imperium unit baselines (from cheat sheet Technology page, base versions)
// attack/defense: roll <= value is a hit (sim uses symmetric attack/defense for now)
export const TI_UNIT_STATS = {
  fighter: { key: 'fighter', name: 'Fighter', attack: 9, defense: 9, hp: 1, cost: 1, capacity: 0 },
  destroyer: { key: 'destroyer', name: 'Destroyer', attack: 9, defense: 9, hp: 1, cost: 1, capacity: 0, barrage: { dice: 2, target: 'fighter', threshold: 9 } },
  cruiser: { key: 'cruiser', name: 'Cruiser', attack: 7, defense: 7, hp: 1, cost: 2, capacity: 0 },
  battleship: { key: 'battleship', name: 'Dreadnought', attack: 5, defense: 5, hp: 2, cost: 4, capacity: 1, bombard: { dice: 1, threshold: 5 } },
  carrier: { key: 'carrier', name: 'Carrier', attack: 9, defense: 9, hp: 1, cost: 3, capacity: 4 }
}

export const DEFAULT_UNIT_SET = TI_UNIT_STATS
