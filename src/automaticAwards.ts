import { GameState, AwardDefinition, AwardAssignment } from './types';

/**
 * Automatic award definitions (computed from stats)
 */
export const automaticAwards: AwardDefinition[] = [
  {
    id: 'fastest_player',
    title: 'Lightning Commander',
    description: 'Fastest average turn time',
    type: 'auto',
  },
  {
    id: 'slowest_player',
    title: 'Analysis Paralysis',
    description: 'Slowest average turn time',
    type: 'auto',
  },
  {
    id: 'most_battles',
    title: 'Warmonger Supreme',
    description: 'Most battles fought',
    type: 'auto',
  },
  {
    id: 'most_objectives',
    title: 'Objective Master',
    description: 'Most objectives scored',
    type: 'auto',
  },
  {
    id: 'most_time',
    title: 'Table Hog',
    description: 'Most total time spent',
    type: 'auto',
  },
];

/**
 * Compute automatic award assignments from game statistics
 */
export function computeAutomaticAwards(gameState: GameState): AwardAssignment[] {
  const assignments: AwardAssignment[] = [];
  const { players, battles, objectives } = gameState;

  // Only players who actually took turns can win the turn-speed awards.
  // (Seeding reduce with players[0] broke these awards whenever the first
  // player had zero turns: their 0/0 average is NaN and never compares.)
  const playersWithTurns = players.filter(p => p.totalTurns > 0);

  // Fastest player (average turn time)
  const fastestPlayer = playersWithTurns
    .reduce((best, current) => {
      const currentAvg = current.totalTimeMs / current.totalTurns;
      const bestAvg = best.totalTimeMs / best.totalTurns;
      return currentAvg < bestAvg ? current : best;
    }, playersWithTurns[0]);

  if (fastestPlayer && fastestPlayer.totalTurns > 0) {
    const avgTime = Math.round(fastestPlayer.totalTimeMs / fastestPlayer.totalTurns / 1000);
    assignments.push({
      awardId: 'fastest_player',
      playerId: fastestPlayer.id,
      reason: `Average turn: ${avgTime}s`,
    });
  }

  // Slowest player (average turn time)
  const slowestPlayer = playersWithTurns
    .reduce((worst, current) => {
      const currentAvg = current.totalTimeMs / current.totalTurns;
      const worstAvg = worst.totalTimeMs / worst.totalTurns;
      return currentAvg > worstAvg ? current : worst;
    }, playersWithTurns[0]);

  if (slowestPlayer && slowestPlayer.totalTurns > 0) {
    const avgTime = Math.round(slowestPlayer.totalTimeMs / slowestPlayer.totalTurns / 1000);
    assignments.push({
      awardId: 'slowest_player',
      playerId: slowestPlayer.id,
      reason: `Average turn: ${avgTime}s`,
    });
  }

  // Most battles
  const battleCounts = new Map<string, number>();
  battles.forEach(battle => {
    battleCounts.set(battle.attackerPlayerId, (battleCounts.get(battle.attackerPlayerId) || 0) + 1);
    battleCounts.set(battle.defenderPlayerId, (battleCounts.get(battle.defenderPlayerId) || 0) + 1);
  });

  if (battleCounts.size > 0) {
    const [mostBattlesPlayerId, battleCount] = Array.from(battleCounts.entries())
      .reduce((max, entry) => entry[1] > max[1] ? entry : max);
    
    assignments.push({
      awardId: 'most_battles',
      playerId: mostBattlesPlayerId,
      reason: `${battleCount} battles`,
    });
  }

  // Most objectives
  const objectiveCounts = new Map<string, number>();
  objectives.forEach(obj => {
    objectiveCounts.set(obj.playerId, (objectiveCounts.get(obj.playerId) || 0) + 1);
  });

  if (objectiveCounts.size > 0) {
    const [mostObjectivesPlayerId, objCount] = Array.from(objectiveCounts.entries())
      .reduce((max, entry) => entry[1] > max[1] ? entry : max);
    
    assignments.push({
      awardId: 'most_objectives',
      playerId: mostObjectivesPlayerId,
      reason: `${objCount} objectives`,
    });
  }

  // Most total time
  const mostTimePlayer = players.reduce((max, current) => 
    current.totalTimeMs > max.totalTimeMs ? current : max
  , players[0]);

  if (mostTimePlayer) {
    const totalMinutes = Math.round(mostTimePlayer.totalTimeMs / 1000 / 60);
    assignments.push({
      awardId: 'most_time',
      playerId: mostTimePlayer.id,
      reason: `${totalMinutes} minutes total`,
    });
  }

  return assignments;
}

/**
 * Ensure every player has at least one award
 * Add a "Galactic Participant" award to players with no awards
 */
export function ensureAllPlayersHaveAwards(
  players: GameState['players'],
  assignments: AwardAssignment[]
): AwardAssignment[] {
  const result = [...assignments];
  const playersWithAwards = new Set(assignments.map(a => a.playerId));

  players.forEach(player => {
    if (!playersWithAwards.has(player.id)) {
      result.push({
        awardId: 'participant',
        playerId: player.id,
        reason: 'Made it through the game',
      });
    }
  });

  return result;
}
