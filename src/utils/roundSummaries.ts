import { GameState, RoundSummary } from '../types';

/**
 * Compute round summaries from game state
 * Calculates fastest/slowest turns, average turn time, battle count per round
 */
export function getRoundSummaries(gameState: GameState): RoundSummary[] {
  const roundMap = new Map<number, RoundSummary>();

  // Initialize summaries for each round that exists
  const maxRound = Math.max(
    gameState.currentRound,
    ...gameState.turns.map((t) => t.roundNumber),
    ...gameState.battles.map((b) => b.roundNumber)
  );

  for (let i = 1; i <= maxRound; i++) {
    roundMap.set(i, {
      roundNumber: i,
      totalDurationSeconds: 0,
      averageTurnDurationSeconds: 0,
      turnCount: 0,
      battleCount: 0,
    });
  }

  // Process turns
  gameState.turns.forEach((turn) => {
    const summary = roundMap.get(turn.roundNumber);
    if (!summary) return;

    const durationSeconds = turn.durationMs / 1000;
    summary.totalDurationSeconds += durationSeconds;
    summary.turnCount += 1;

    const player = gameState.players.find((p) => p.id === turn.playerId);
    const playerName = player?.name || 'Unknown';

    // Check for fastest turn
    if (
      !summary.fastestTurn ||
      durationSeconds < summary.fastestTurn.durationSeconds
    ) {
      summary.fastestTurn = {
        playerId: turn.playerId,
        playerName,
        durationSeconds,
      };
    }

    // Check for slowest turn
    if (
      !summary.slowestTurn ||
      durationSeconds > summary.slowestTurn.durationSeconds
    ) {
      summary.slowestTurn = {
        playerId: turn.playerId,
        playerName,
        durationSeconds,
      };
    }
  });

  // Calculate averages and most active player
  roundMap.forEach((summary) => {
    if (summary.turnCount > 0) {
      summary.averageTurnDurationSeconds =
        summary.totalDurationSeconds / summary.turnCount;

      // Find most active player (most turns in this round)
      const playerTurnCounts = new Map<string, number>();
      gameState.turns
        .filter((t) => t.roundNumber === summary.roundNumber)
        .forEach((turn) => {
          const count = playerTurnCounts.get(turn.playerId) || 0;
          playerTurnCounts.set(turn.playerId, count + 1);
        });

      let maxTurns = 0;
      let mostActiveId = '';
      playerTurnCounts.forEach((count, playerId) => {
        if (count > maxTurns) {
          maxTurns = count;
          mostActiveId = playerId;
        }
      });

      if (mostActiveId) {
        const player = gameState.players.find((p) => p.id === mostActiveId);
        summary.mostActivePlayerId = mostActiveId;
        summary.mostActivePlayerName = player?.name || 'Unknown';
      }
    }

    // Count battles in this round
    summary.battleCount = gameState.battles.filter(
      (b) => b.roundNumber === summary.roundNumber
    ).length;
  });

  return Array.from(roundMap.values()).sort(
    (a, b) => a.roundNumber - b.roundNumber
  );
}

/**
 * Format seconds to mm:ss
 */
export function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
