import { Objective, Player, GameState } from '../types';

export interface ObjectiveEligibility {
  objectiveId: string;
  playerId: string;
  isEligible: boolean;
  reason: string;
  autoDetected: boolean;
}

// Check if a player can score a specific objective
export function checkObjectiveEligibility(
  objective: Objective,
  player: Player,
  gameState: GameState
): ObjectiveEligibility {
  const result: ObjectiveEligibility = {
    objectiveId: objective.id,
    playerId: player.id,
    isEligible: false,
    reason: '',
    autoDetected: false,
  };

  // Can't score if already scored
  if (objective.scoredBy && objective.scoredBy.includes(player.id)) {
    result.reason = 'Already scored';
    return result;
  }

  // Check if it's the right phase for this objective type
  if (objective.type === 'public') {
    if (gameState.currentPhase !== 'Status') {
      result.reason = 'Can only score in Status Phase';
      return result;
    }
  }

  // Secret objectives can be scored anytime during Status Phase
  if (objective.type === 'secret') {
    if (gameState.currentPhase !== 'Status') {
      result.reason = 'Can only score in Status Phase';
      return result;
    }
  }

  // Auto-detection rules based on objective name/description
  const name = objective.name.toLowerCase();
  const description = objective.description?.toLowerCase() || '';

  // VP-based objectives
  if (name.includes('custodians') || description.includes('custodians token')) {
    result.isEligible = gameState.custodiansClaimed;
    result.reason = result.isEligible ? '✓ Custodians claimed' : 'Need to claim Custodians of Mecatol Rex';
    result.autoDetected = true;
    return result;
  }

  if (name.includes('mecatol') && !name.includes('custodians')) {
    result.isEligible = gameState.mecaxTaken;
    result.reason = result.isEligible ? '✓ Control Mecatol Rex' : 'Need to control Mecatol Rex';
    result.autoDetected = true;
    return result;
  }

  // Control-based objectives
  if (name.includes('corner of the galaxy')) {
    result.reason = 'Control 3 planets in a corner of the map (manual check)';
    result.autoDetected = false;
    return result;
  }

  if (name.includes('edge of the galaxy')) {
    result.reason = 'Control 3 planets on the edge of the map (manual check)';
    result.autoDetected = false;
    return result;
  }

  // Tech objectives
  if (name.includes('technological') || description.includes('3 technologies in the same color')) {
    result.reason = 'Own 3 technologies of the same color (manual check)';
    result.autoDetected = false;
    return result;
  }

  if (name.includes('develop weaponry') || description.includes('2 unit upgrade')) {
    result.reason = 'Own 2 unit upgrade technologies (manual check)';
    result.autoDetected = false;
    return result;
  }

  // Resource/Influence objectives
  if (name.includes('diverse support') || description.includes('8 resource') || description.includes('8 influence')) {
    result.reason = 'Control planets with 8+ resources or 8+ influence (manual check)';
    result.autoDetected = false;
    return result;
  }

  // Fleet objectives
  if (name.includes('armada') || description.includes('flagship')) {
    result.reason = 'Have flagship and 2 war suns or 2 dreadnoughts (manual check)';
    result.autoDetected = false;
    return result;
  }

  // Victory point objectives
  if (description.includes('have') && description.includes('victory point')) {
    const match = description.match(/have (\d+).*victory point/);
    if (match) {
      const required = parseInt(match[1]);
      result.isEligible = player.victoryPoints >= required;
      result.reason = result.isEligible 
        ? `✓ Have ${required}+ VP (${player.victoryPoints} VP)` 
        : `Need ${required} VP (have ${player.victoryPoints})`;
      result.autoDetected = true;
      return result;
    }
  }

  // Secret objectives - mostly manual
  if (objective.type === 'secret') {
    result.reason = 'Check objective requirements (manual)';
    result.autoDetected = false;
    return result;
  }

  // Default: manual check required
  result.reason = 'Check objective requirements (manual)';
  result.autoDetected = false;
  return result;
}

// Get all scorable objectives for a player
export function getScorableObjectives(
  player: Player,
  gameState: GameState
): ObjectiveEligibility[] {
  const eligibilities: ObjectiveEligibility[] = [];

  for (const objective of gameState.objectives) {
    const eligibility = checkObjectiveEligibility(objective, player, gameState);
    
    // Only include if eligible or if auto-detection found a clear result
    if (eligibility.isEligible || eligibility.autoDetected) {
      eligibilities.push(eligibility);
    }
  }

  return eligibilities;
}

// Get notification-worthy objectives (eligible to score)
export function getNotifiableObjectives(
  player: Player,
  gameState: GameState
): ObjectiveEligibility[] {
  const scorable = getScorableObjectives(player, gameState);
  return scorable.filter(e => e.isEligible && e.autoDetected);
}
