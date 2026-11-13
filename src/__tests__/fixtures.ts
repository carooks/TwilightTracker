import type { GameState, Player } from '../types';

export function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: overrides.id ?? 'p1',
    name: 'Player',
    faction: 'The Barony of Letnev',
    color: '#f00',
    victoryPoints: 0,
    publicObjectivesScored: 0,
    secretObjectivesScored: 0,
    totalTurns: 0,
    totalTimeMs: 0,
    timeByPhase: { Strategy: 0, Action: 0, Status: 0, Agenda: 0 } as Player['timeByPhase'],
    hasPassed: false,
    ...overrides,
  };
}

export function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    players: [],
    currentPlayerIndex: 0,
    currentRound: 1,
    currentPhase: 'Action',
    gameStartTime: 0,
    totalPausedTimeMs: 0,
    pauseStartTime: null,
    objectives: [],
    turns: [],
    battles: [],
    agendas: [],
    currentTurnStartTime: null,
    isGameActive: true,
    phaseStartTime: 0,
    timeByPhase: { Strategy: 0, Action: 0, Status: 0, Agenda: 0 } as GameState['timeByPhase'],
    vpHistory: [],
    turnOrder: [],
    mecaxTaken: false,
    custodiansClaimed: false,
    agendaUnlocked: false,
    ...overrides,
  } as GameState;
}
