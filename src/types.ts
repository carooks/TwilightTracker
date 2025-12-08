// Core data types for Twilight Imperium Game Tracker

export type Phase = 'Strategy' | 'Action' | 'Status' | 'Agenda';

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
}

export interface Objective {
  id: string;
  playerId: string;
  type: 'public' | 'secret';
  name: string;
  vpValue: number;
  roundScored: number;
  timestamp: number;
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

export interface GameState {
  players: Player[];
  currentPlayerIndex: number;
  currentRound: number;
  currentPhase: Phase; // Current game phase
  gameStartTime: number; // Timestamp when game started
  totalPausedTimeMs: number; // Time paused (if we add pause functionality)
  objectives: Objective[];
  turns: Turn[]; // History of all turns
  battles: Battle[]; // History of all battles
  currentTurnStartTime: number | null; // When current player's turn started
  isGameActive: boolean; // Is a game currently running
  phaseStartTime: number; // When current phase started
  timeByPhase: Record<Phase, number>; // Total time spent in each phase
  // VP history for charting
  vpHistory: Array<{
    roundNumber: number;
    playerVPs: Record<string, number>; // playerId -> VP at that round
  }>;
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
  players: Array<{
    name: string;
    faction: string;
    color: string;
  }>;
}
