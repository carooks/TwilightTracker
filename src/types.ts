// Core data types for Twilight Imperium Game Tracker

export type Phase = 'Strategy' | 'Action' | 'Status' | 'Agenda';

export type AwardType = 'auto' | 'subjective';

export type CombatStep = 
  | 'setup'           // Choose players and fleets
  | 'anti-fighter'    // Anti-Fighter Barrage
  | 'space-cannon'    // Space Cannon Offense
  | 'announce-retreat'// Announce retreats
  | 'roll-dice'       // Roll combat dice
  | 'assign-hits'     // Assign hits
  | 'retreat'         // Execute retreat
  | 'complete';       // Battle complete

export interface CombatUnit {
  type: string;
  attack: number;
  combat: number;
  sustainDamage: boolean;
  damaged: boolean;
  afb?: { dice: number; hit: number };
  spaceCannon?: { dice: number; hit: number };
}

export interface ActiveCombat {
  id: string;
  attackerPlayerId: string;
  defenderPlayerId: string;
  attackerFleet: CombatUnit[];
  defenderFleet: CombatUnit[];
  currentStep: CombatStep;
  currentRound: number;
  attackerRolls: number[];
  defenderRolls: number[];
  attackerRetreat: boolean;
  defenderRetreat: boolean;
  history: {
    round: number;
    step: CombatStep;
    description: string;
    timestamp: number;
  }[];
}

export interface AwardDefinition {
  id: string;
  title: string;
  description: string;
  type: AwardType;
}

export interface AwardAssignment {
  awardId: string;
  playerId: string;
  reason?: string;
}

export interface Planet {
  id: string;
  name: string;
  resources: number;
  influence: number;
  exhausted: boolean;
}

export interface Player {
  id: string;
  name: string;
  faction: string;
  color: string;
  victoryPoints: number;
  publicObjectivesScored: number;
  secretObjectivesScored: number;
  totalTurns: number;
  totalTimeMs: number; // Total time spent in milliseconds
  // Per-phase time tracking
  timeByPhase: Record<Phase, number>; // Time in ms per phase
  // NEW: Phase flow fields
  hasPassed: boolean;
  strategyCard?: string; // Strategy card assigned in Strategy Phase
  planets?: Planet[];
}

export interface Objective {
  id: string;
  playerId: string;
  type: 'public' | 'secret';
  name: string;
  description?: string;
  vpValue: number;
  roundScored: number;
  timestamp: number;
  scoredBy?: string[];
}

export interface Turn {
  id: string;
  playerId: string;
  roundNumber: number;
  phase: Phase;
  startTime: number;
  endTime: number;
  durationMs: number;
}

export interface Battle {
  id: string;
  roundNumber: number;
  phase: Phase;
  location: string;
  attackerPlayerId: string;
  defenderPlayerId: string;
  winnerPlayerId: string;
  loserPlayerId: string;
  attackerFleets: string;
  defenderFleets: string;
  notes: string;
  durationSeconds?: number;
  timestamp: number;
  // Extended battle details
  attackerUnitsBefore?: string;
  defenderUnitsBefore?: string;
  attackerUnitsAfter?: string;
  defenderUnitsAfter?: string;
  attackerLossesSummary?: string;
  defenderLossesSummary?: string;
  keyEvents?: string[];
}

export interface Agenda {
  id: string;
  roundNumber: number;
  title: string;
  type: 'Law' | 'Directive' | 'Other';
  result: string;
  timestamp: number;
  /** How the vote went. Older saves have no outcome; their laws count as passed. */
  outcome?: 'for' | 'against' | 'elected';
  /** Player, planet or card the agenda elected. */
  elected?: string;
  /** Round a law was repealed or discarded; it is no longer in play after this. */
  repealedRound?: number;
}

export interface GameState {
  players: Player[];
  currentPlayerIndex: number;
  currentRound: number;
  currentPhase: Phase; // Current game phase
  // Table roles (can change mid-round, e.g. Politics)
  speakerPlayerId?: string | null;
  // Convenience field used by PlayerView; derived from currentPhase/turnOrder/currentPlayerIndex
  activePlayerId?: string | null;
  gameStartTime: number; // Timestamp when game started
  totalPausedTimeMs: number; // Time paused (if we add pause functionality)
  pauseStartTime: number | null; // Timestamp when a pause began (null when not paused)
  objectives: Objective[];
  turns: Turn[]; // History of all turns
  battles: Battle[]; // History of all battles
  agendas: Agenda[]; // History of all agendas resolved
  currentTurnStartTime: number | null; // When current player's turn started
  isGameActive: boolean; // Is a game currently running
  phaseStartTime: number; // When current phase started
  timeByPhase: Record<Phase, number>; // Total time spent in each phase
  // VP history for charting
  vpHistory: Array<{
    roundNumber: number;
    playerVPs: Record<string, number>; // playerId -> VP at that round
  }>;
  // NEW: Phase flow fields
  turnOrder: string[]; // Array of player IDs, set each Strategy Phase
  mecaxTaken: boolean; // Mecatol Rex controlled
  custodiansClaimed: boolean; // Custodians token claimed
  agendaUnlocked: boolean; // Whether Agenda Phase is available
  /** Victory points needed to win (10 standard, 14 long game). Missing means 10. */
  vpTarget?: number;
  /** Player whose win has already been announced, so it only pops up once. */
  victoryAnnounced?: string | null;
  /** Use the Thunder's Edge Construction and Warfare cards. Missing means yes. */
  thundersEdgeCards?: boolean;

  // Optional: per-player vote counts for the current Agenda Phase (playerId -> votes on each agenda)
  agendaVoteTracker?: Record<string, { votesAgenda1: number; votesAgenda2: number }>;

  // Optional: lightweight per-phase checklist state (keyed by `${round}:${phase}:${itemId}`)
  phaseChecklist?: Record<string, boolean>;

  // Optional: objective relay state for mobile players (reveal -> request -> approve)
  objectiveRelay?: {
    revealedObjectives: Array<{
      objectiveName: string;
      vpValue: number;
      type: 'public' | 'secret';
    }>;
    scoreRequests: Array<{
      id: string;
      playerId: string;
      objectiveName: string;
      vpValue: number;
      type: 'public' | 'secret';
      status: 'pending' | 'approved' | 'rejected';
      requestedAt: number;
      decidedAt?: number;
    }>;
  };
}

export interface RoundSummary {
  roundNumber: number;
  totalDurationSeconds: number;
  averageTurnDurationSeconds: number;
  fastestTurn?: { playerId: string; playerName: string; durationSeconds: number };
  slowestTurn?: { playerId: string; playerName: string; durationSeconds: number };
  mostActivePlayerId?: string;
  mostActivePlayerName?: string;
  turnCount: number;
  battleCount: number;
}

export interface GameSetupForm {
  playerCount: number;
  vpTarget?: number;
  players: Array<{
    name: string;
    faction: string;
    color: string;
  }>;
}
