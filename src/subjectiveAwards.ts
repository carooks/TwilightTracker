import { AwardDefinition } from './types';

/**
 * Subjective awards for end-game survey
 * GoldenEye-style parody awards for Twilight Imperium
 */
export const subjectiveAwards: AwardDefinition[] = [
  {
    id: 'intoxicated_sovereign',
    title: 'The Intoxicated Sovereign',
    description: 'Who drank the most?',
    type: 'subjective',
  },
  {
    id: 'war_criminal',
    title: 'The War Criminal',
    description: 'Who committed the most crimes against space-kind?',
    type: 'subjective',
  },
  {
    id: 'chicken_mecatol',
    title: 'Chicken of Mecatol',
    description: 'Who talked big about taking Mecatol… and never did?',
    type: 'subjective',
  },
  {
    id: 'black_hole_fun',
    title: 'Black Hole of Fun',
    description: 'Who most consistently slowed or derailed the game?',
    type: 'subjective',
  },
  {
    id: 'dumpster_fire_strategist',
    title: 'Dumpster Fire Strategist',
    description: 'Who made the most hilariously bad decisions?',
    type: 'subjective',
  },
  {
    id: 'table_mom',
    title: 'Table Mom',
    description: 'Who helped the table the most (snacks, rules, reminders, diplomacy)?',
    type: 'subjective',
  },
  {
    id: 'master_negotiator',
    title: 'Master Negotiator',
    description: 'Who was the best deal-maker?',
    type: 'subjective',
  },
  {
    id: 'the_betrayed',
    title: 'The Betrayed',
    description: 'Who got screwed over the most by broken deals or surprise attacks?',
    type: 'subjective',
  },
  {
    id: 'intoxicated_diplomat',
    title: 'The Intoxicated Diplomat',
    description: 'Who combined drinking + dealmaking in chaotic ways?',
    type: 'subjective',
  },
  {
    id: 'admiral_faceplant',
    title: 'Admiral Faceplant',
    description: 'Who had the most spectacular fleet disaster?',
    type: 'subjective',
  },
  {
    id: 'afk_champion',
    title: 'AFK Champion',
    description: 'Who most often forgot it was their turn or wandered off?',
    type: 'subjective',
  },
];

/**
 * Award icon mapping (emoji/unicode for now, can be replaced with SVG later)
 */
export const awardIcons: Record<string, string> = {
  intoxicated_sovereign: '🍺',
  war_criminal: '💣',
  chicken_mecatol: '🐔',
  black_hole_fun: '🕳️',
  dumpster_fire_strategist: '🔥',
  table_mom: '🤱',
  master_negotiator: '🤝',
  the_betrayed: '🗡️',
  intoxicated_diplomat: '🍷',
  admiral_faceplant: '💥',
  afk_champion: '😴',
  // Automatic awards (to be defined elsewhere)
  fastest_player: '⚡',
  slowest_player: '🐌',
  most_battles: '⚔️',
  most_objectives: '🎯',
  participant: '🌟',
};
