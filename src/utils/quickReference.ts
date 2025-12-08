// Common rules and quick references extracted from the rulebook
export const quickReferenceData = {
  combat: {
    title: 'Space Combat',
    steps: [
      '1. Anti-Fighter Barrage (if applicable)',
      '2. Announce Retreats',
      '3. Make Combat Rolls',
      '4. Assign Hits',
      '5. Retreat (if announced)',
      'Repeat steps 2-5 until combat ends',
    ],
    notes: 'Combat ends when one player has no ships remaining or retreats.',
  },
  groundCombat: {
    title: 'Ground Combat',
    steps: [
      '1. Bombardment (if applicable)',
      '2. Make Combat Rolls',
      '3. Assign Hits',
      'Repeat steps 2-3 until combat ends',
    ],
    notes: 'Ground combat continues until one player has no ground forces.',
  },
  actionPhase: {
    title: 'Tactical Action',
    steps: [
      '1. Activation: Place command token in system',
      '2. Movement: Move ships to activated system',
      '3. Space Cannon Defense (if applicable)',
      '4. Space Combat (if applicable)',
      '5. Invasion: Land ground forces',
      '6. Production: Build units with space docks',
    ],
    notes: 'Cannot activate systems with your command tokens.',
  },
  statusPhase: {
    title: 'Status Phase',
    steps: [
      '1. Score Objectives',
      '2. Reveal Public Objective',
      '3. Draw Action Cards',
      '4. Remove Command Tokens',
      '5. Gain and Redistribute Command Tokens',
      '6. Ready Cards',
      '7. Repair Units',
      '8. Return Strategy Cards',
    ],
    notes: 'Perform steps in order. All players do each step simultaneously.',
  },
  objectives: {
    title: 'Scoring Objectives',
    public: 'Revealed to all players. Score during Status Phase.',
    secret: 'Hidden from other players. Score immediately when conditions met.',
    custodians: 'Score by taking Mecatol Rex with units. Worth 1 VP.',
    notes: 'Can only score 1 public objective per Status Phase.',
  },
  strategyCards: {
    title: 'Strategy Cards',
    usage: 'Play during Action Phase as strategic action.',
    primary: 'Card owner must perform primary ability.',
    secondary: 'Other players may perform secondary ability (usually costs resources).',
    notes: 'Each player chooses one strategy card per round.',
  },
  discordantStars: {
    title: 'Discordant Stars Expansion',
    overview: 'Fan-made expansion adding 27 new factions with unique mechanics.',
    newMechanics: 'Adds relic fragments, legendary planets, new action cards, and faction-specific abilities.',
    compatibility: 'Designed for base TI4 and can be mixed with official expansions.',
    notes: 'Press F2 and select "Discordant Stars" tab to download full faction reference.',
  },
};

export const unitStats = {
  infantry: { combat: '8', cost: '0.5', capacity: 0, move: 0 },
  fighter: { combat: '9', cost: '0.5', capacity: 0, move: 1 },
  destroyer: { combat: '9', cost: '1', capacity: 0, move: 2, afb: '9x2' },
  cruiser: { combat: '7', cost: '2', capacity: 0, move: 2 },
  carrier: { combat: '9', cost: '3', capacity: 4, move: 1 },
  dreadnought: { combat: '5', cost: '4', capacity: 1, move: 1, bombard: '5x2' },
  warSun: { combat: '3x3', cost: '12', capacity: 6, move: 2, bombard: '3x3' },
  flagship: { combat: 'Varies', cost: '8', capacity: 'Varies', move: 1 },
  pds: { combat: 'Space Cannon 6', cost: '2', capacity: 0, move: 0 },
  spaceDock: { combat: 'N/A', cost: '4', capacity: 0, move: 0, production: '2+planet' },
  mech: { combat: '6', cost: '2', capacity: 0, move: 0 },
};

export const phaseDescriptions = {
  Strategy: 'Players choose strategy cards in initiative order.',
  Action: 'Players take turns performing tactical, strategic, or component actions.',
  Status: 'Score objectives, refresh cards, and prepare for next round.',
  Agenda: 'Vote on agenda cards that affect the game.',
};
