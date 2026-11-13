/**
 * Strategy card text (Prophecy of Kings wording). Thunder's Edge reprints Construction and Warfare
 * with new abilities; those are in `thundersEdge`.
 */
export interface StrategyCardText {
  primary: string[];
  secondary: string[];
}

export interface StrategyCardInfo extends StrategyCardText {
  number: number;
  name: string;
  color: string;
  thundersEdge?: StrategyCardText;
}

export const STRATEGY_CARDS: StrategyCardInfo[] = [
  {
    number: 1,
    name: 'Leadership',
    color: '#dc2626',
    primary: ['Gain 3 command tokens.', 'Spend any amount of influence to gain 1 command token for every 3 influence spent.'],
    secondary: ['Spend any amount of influence to gain 1 command token for every 3 influence spent.'],
  },
  {
    number: 2,
    name: 'Diplomacy',
    color: '#f97316',
    primary: [
      'Choose 1 system other than the Mecatol Rex system that contains a planet you control; each other player places a command token from their reinforcements in the chosen system. Then, ready up to 2 exhausted planets you control.',
    ],
    secondary: ['Spend 1 token from your strategy pool to ready up to 2 exhausted planets you control.'],
  },
  {
    number: 3,
    name: 'Politics',
    color: '#eab308',
    primary: [
      'Choose a player other than the speaker. That player gains the speaker token.',
      'Draw 2 action cards.',
      'Look at the top 2 cards of the agenda deck. Place each card on the top or bottom of the deck in any order.',
    ],
    secondary: ['Spend 1 token from your strategy pool to draw 2 action cards.'],
  },
  {
    number: 4,
    name: 'Construction',
    color: '#22c55e',
    primary: ['Place 1 PDS or 1 space dock on a planet you control.', 'Place 1 PDS on a planet you control.'],
    secondary: [
      'Spend 1 token from your strategy pool and place it in any system; you may place either 1 space dock or 1 PDS on a planet you control in that system.',
    ],
    thundersEdge: {
      primary: [
        'Either place 1 structure on a planet you control, or use the PRODUCTION ability of 1 of your space docks.',
        'Place 1 structure on a planet you control.',
      ],
      secondary: ['Spend 1 token from your strategy pool to place 1 structure on a planet you control.'],
    },
  },
  {
    number: 5,
    name: 'Trade',
    color: '#14b8a6',
    primary: [
      'Gain 3 trade goods.',
      'Replenish commodities.',
      'Choose any number of other players. Those players use the secondary ability of this strategy card without spending a command token.',
    ],
    secondary: ['Spend 1 token from your strategy pool to replenish your commodities.'],
  },
  {
    number: 6,
    name: 'Warfare',
    color: '#0ea5e9',
    primary: [
      'Remove 1 of your command tokens from the game board; then, gain 1 command token.',
      'Redistribute any number of the command tokens on your command sheet.',
    ],
    secondary: ['Spend 1 token from your strategy pool to use the PRODUCTION ability of 1 of your space docks in your home system.'],
    thundersEdge: {
      primary: [
        'Perform a tactical action in any system without placing a command token, even if the system already has your command token in it; that system still counts as being activated.',
        'You may redistribute your command tokens before and after this action.',
      ],
      secondary: ['Spend 1 token from your strategy pool to use the PRODUCTION abilities of the units in your home system.'],
    },
  },
  {
    number: 7,
    name: 'Technology',
    color: '#2563eb',
    primary: ['Research 1 technology.', 'Spend 6 resources to research 1 technology.'],
    secondary: ['Spend 1 token from your strategy pool and 4 resources to research 1 technology.'],
  },
  {
    number: 8,
    name: 'Imperial',
    color: '#7c3aed',
    primary: [
      'Immediately score 1 public objective if you fulfill its requirements.',
      'Gain 1 victory point if you control Mecatol Rex; otherwise, draw 1 secret objective.',
    ],
    secondary: ['Spend 1 token from your strategy pool to draw 1 secret objective.'],
  },
];

/** "4 - Construction" (how the tracker stores a pick) to the card. */
export function strategyCardFromLabel(label: string | undefined | null): StrategyCardInfo | undefined {
  const n = Number(String(label ?? '').trim().split(/\s/)[0]);
  return STRATEGY_CARDS.find((c) => c.number === n);
}

export function cardText(card: StrategyCardInfo, thundersEdge: boolean): StrategyCardText {
  return thundersEdge && card.thundersEdge ? card.thundersEdge : card;
}
