import type { GameState, Player } from '../types';

export interface NewPlayerInput {
  id: string;
  name: string;
  faction: string;
  color: string;
}

const emptyPhaseTimes = () => ({ Strategy: 0, Action: 0, Status: 0, Agenda: 0 });

export function createPlayer({ id, name, faction, color }: NewPlayerInput): Player {
  return {
    id,
    name,
    faction,
    color,
    victoryPoints: 0,
    publicObjectivesScored: 0,
    secretObjectivesScored: 0,
    totalTurns: 0,
    totalTimeMs: 0,
    timeByPhase: emptyPhaseTimes(),
    hasPassed: false,
    strategyCard: undefined,
    planets: [],
  };
}

/** Fresh game at round 1, Strategy phase. Used by both solo setup and the multiplayer host. */
export function createNewGameState(players: Player[], now: number = Date.now(), vpTarget = 10): GameState {
  return {
    players,
    vpTarget,
    victoryAnnounced: null,
    currentPlayerIndex: 0,
    currentRound: 1,
    currentPhase: 'Strategy',
    speakerPlayerId: null,
    activePlayerId: players[0]?.id ?? null,
    gameStartTime: now,
    totalPausedTimeMs: 0,
    pauseStartTime: null,
    objectives: [],
    turns: [],
    battles: [],
    agendas: [],
    currentTurnStartTime: null,
    isGameActive: true,
    phaseStartTime: now,
    timeByPhase: emptyPhaseTimes(),
    vpHistory: [
      {
        roundNumber: 1,
        playerVPs: Object.fromEntries(players.map((p) => [p.id, 0])),
      },
    ],
    turnOrder: players.map((p) => p.id),
    mecaxTaken: false,
    custodiansClaimed: false,
    agendaUnlocked: false,
    phaseChecklist: {},
    objectiveRelay: {
      revealedObjectives: [],
      scoreRequests: [],
    },
    agendaVoteTracker: {},
  };
}
