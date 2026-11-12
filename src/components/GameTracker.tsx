import { useEffect, useRef, useState, useCallback } from 'react';
import { GameState, Objective, Battle, Turn, Agenda } from '../types';
import { useGameTimer, formatTime } from '../hooks/useGameTimer';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useHardwareBridge } from '../hooks/useHardwareBridge';
import { useAudio } from '../hooks/useAudio';
import { useControllerBindings } from '../hooks/useControllerBindings';
import { PlayerRow } from './PlayerRow';
import { ObjectivesModal } from './ObjectivesModal';
import { PhaseSelector } from './PhaseSelector';
import { BattlesPanel } from './BattlesPanel';
import { ChartsPanel } from './ChartsPanel';
import { DataExportPanel } from './DataExportPanel';
import { RoundSummaryPanel } from './RoundSummaryPanel';
import { QuickStats } from './QuickStats';
import { KeyboardShortcutsHelp } from './KeyboardShortcutsHelp';
import { RulebookViewer } from './RulebookViewer';
import { QuickReferenceCard } from './QuickReferenceCard';
import { EndGameAwardsModal } from './EndGameAwardsModal';
import { PhaseChecklistPanel } from './PhaseChecklistPanel';
import { ObjectiveLibrary, ObjectiveCard } from './ObjectiveLibrary';
import { StrategyPhasePanel } from './StrategyPhasePanel';
import { StatusPhasePanel } from './StatusPhasePanel';
import { AgendaPhasePanel } from './AgendaPhasePanel';
import { HardwareControllerPanel } from './HardwareControllerPanel';
import { ObjectiveNotifications } from './ObjectiveNotifications';
import { MyGamesTab } from './MyGamesTab';
import type { AuthState } from '../hooks/useSupabaseAuth';
import { archiveCompletedGame } from '../lib/gameArchive';
import {
  allStrategyCardsAssigned,
  allPlayersPassed,
  getNextActivePlayerIndex,
  resetPlayerPasses,
  deriveTurnOrder,
} from '../gameLogic';

interface GameTrackerProps {
  gameState: GameState;
  onUpdateGameState: (updates: Partial<GameState>) => void;
  onNewGame: () => void;
  roomCode?: string;
  auth?: AuthState;
  onOpenLogin?: () => void;
  toast: {
    success: (message: string, duration?: number) => string;
    error: (message: string, duration?: number) => string;
    info: (message: string, duration?: number) => string;
    warning: (message: string, duration?: number) => string;
  };
}

type TabView = 'tracker' | 'battles' | 'analytics' | 'rounds' | 'log' | 'data' | 'history';

interface HistoryState {
  state: GameState;
  action: string;
  timestamp: number;
}

export function GameTracker({
  gameState,
  onUpdateGameState,
  onNewGame,
  roomCode,
  auth,
  onOpenLogin,
  toast,
}: GameTrackerProps) {
  const resolveActivePlayerIdFromState = (state: GameState): string | null => {
    if (state.currentPhase === 'Action' && Array.isArray(state.turnOrder) && state.turnOrder.length > 0) {
      return state.turnOrder[state.currentPlayerIndex] || null;
    }
    return state.players?.[state.currentPlayerIndex]?.id || null;
  };

  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);
  const [activeTab, setActiveTab] = useState<TabView>('tracker');
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [showRulebook, setShowRulebook] = useState(false);
  const [showQuickRef, setShowQuickRef] = useState(false);
  const [showEndGameModal, setShowEndGameModal] = useState(false);
  const [showObjectiveLibrary, setShowObjectiveLibrary] = useState(false);
  const [serverMetrics, setServerMetrics] = useState<any | null>(null);
  const [serverMetricsError, setServerMetricsError] = useState<string | null>(null);
  const [serverMetricsLoading, setServerMetricsLoading] = useState(false);
  const [diagnosticsToken, setDiagnosticsToken] = useState(() => {
    try {
      return sessionStorage.getItem('diagnosticsToken') || '';
    } catch {
      return '';
    }
  });
  const [objectiveLibraryContext, setObjectiveLibraryContext] = useState<{
    playerId: string | null;
    mode: 'score' | 'browse' | 'reveal';
  }>({ playerId: null, mode: 'browse' });
  const [hardwareEnabled, setHardwareEnabled] = useState(false);
  
  const audio = useAudio();
  const controllerBindingsHook = useControllerBindings({ enabled: hardwareEnabled });
  const controllerBindings = controllerBindingsHook.bindings;

  const { totalGameTimeMs, currentTurnTimeMs } = useGameTimer(
    gameState.gameStartTime,
    gameState.currentTurnStartTime,
    gameState.isGameActive,
    gameState.totalPausedTimeMs,
    gameState.pauseStartTime
  );

  // Get current player - respect turn order in Action phase
  const getCurrentPlayer = () => {
    if (gameState.currentPhase === 'Action' && gameState.turnOrder.length > 0) {
      const currentPlayerId = gameState.turnOrder[gameState.currentPlayerIndex];
      return gameState.players.find(p => p.id === currentPlayerId) || gameState.players[0];
    }
    return gameState.players[gameState.currentPlayerIndex];
  };
  const currentPlayer = getCurrentPlayer();

  // Get ordered players for display - respect turn order in Action phase
  const getOrderedPlayers = () => {
    if (gameState.currentPhase === 'Action' && gameState.turnOrder.length > 0) {
      return gameState.turnOrder.map(playerId => 
        gameState.players.find(p => p.id === playerId)
      ).filter(p => p !== undefined);
    }
    return gameState.players;
  };
  const orderedPlayers = getOrderedPlayers();

  const prevPhaseRef = useRef(gameState.currentPhase);
  const prevActivePlayerIdRef = useRef<string | null>(resolveActivePlayerIdFromState(gameState));
  const autoBeganActionRoundRef = useRef<number | null>(null);
  const autoProceededToStatusRoundRef = useRef<number | null>(null);
  const autoPausedForStrategyRoundRef = useRef<number | null>(null);

  // Save state to history before making changes
  const saveToHistory = useCallback((action: string) => {
    setHistory((prev) => [
      ...prev.slice(-19), // Keep last 20 states
      {
        state: JSON.parse(JSON.stringify(gameState)),
        action,
        timestamp: Date.now(),
      },
    ]);
  }, [gameState]);

  // Undo last action
  const handleUndo = useCallback(() => {
    if (history.length === 0) {
      toast.warning('Nothing to undo');
      return;
    }

    const lastState = history[history.length - 1];
    onUpdateGameState(lastState.state);
    setHistory((prev) => prev.slice(0, -1));
    toast.info(`Undid: ${lastState.action}`);
  }, [history, onUpdateGameState, toast]);

  // Handle phase change
  const handlePhaseChange = useCallback((newPhase: typeof gameState.currentPhase) => {
    const now = Date.now();
    const pauseDuration = (gameState.pauseStartTime && !gameState.isGameActive)
      ? Math.max(0, now - gameState.pauseStartTime)
      : 0;
    const phaseElapsed = Math.max(0, (now - gameState.phaseStartTime) - pauseDuration);
    
    // Update time tracking for the phase that just ended
    const updatedTimeByPhase = { ...gameState.timeByPhase };
    updatedTimeByPhase[gameState.currentPhase] += phaseElapsed;

    saveToHistory(`Phase change to ${newPhase}`);
    
    onUpdateGameState({
      currentPhase: newPhase,
      phaseStartTime: now,
      timeByPhase: updatedTimeByPhase,
      // If we were paused, finalize that pause on phase change.
      ...(pauseDuration > 0
        ? {
            isGameActive: true,
            totalPausedTimeMs: gameState.totalPausedTimeMs + pauseDuration,
            pauseStartTime: null,
            currentTurnStartTime: null,
          }
        : {}),
    });

    toast.info(`Phase changed to ${newPhase}`);
  }, [gameState.currentPhase, gameState.phaseStartTime, gameState.timeByPhase, onUpdateGameState, saveToHistory, toast]);

  // Start a player's turn
  const handleStartTurn = useCallback(() => {
    saveToHistory('Start turn');
    
    onUpdateGameState({
      currentTurnStartTime: Date.now(),
    });

    toast.success(`${currentPlayer.name}'s turn started`);
  }, [currentPlayer.name, onUpdateGameState, saveToHistory, toast]);

  // End current player's turn and advance to next player
  const handleEndTurn = () => {
    if (!gameState.currentTurnStartTime) return;

    audio.play('turn-change', { volume: 0.6 });

    const now = Date.now();
    const turnDuration = now - gameState.currentTurnStartTime;
    const updatedPlayers = [...gameState.players];
    const currentPlayerData = updatedPlayers[gameState.currentPlayerIndex];

    // Create turn record
    const newTurn: Turn = {
      id: `turn_${now}_${Math.random()}`,
      playerId: currentPlayerData.id,
      roundNumber: gameState.currentRound,
      phase: gameState.currentPhase,
      startTime: gameState.currentTurnStartTime,
      endTime: now,
      durationMs: turnDuration,
    };

    // Update player stats
    updatedPlayers[gameState.currentPlayerIndex] = {
      ...currentPlayerData,
      totalTurns: currentPlayerData.totalTurns + 1,
      totalTimeMs: currentPlayerData.totalTimeMs + turnDuration,
      timeByPhase: {
        ...currentPlayerData.timeByPhase,
        [gameState.currentPhase]: currentPlayerData.timeByPhase[gameState.currentPhase] + turnDuration,
      },
    };

    // Advance to next player - use phase-aware logic
    let nextPlayerIndex: number;
    if (gameState.currentPhase === 'Action' && gameState.turnOrder.length > 0) {
      // In Action Phase, use turn order and skip passed players
      const turnOrderLength = gameState.turnOrder.length;
      let attempts = 0;
      nextPlayerIndex = (gameState.currentPlayerIndex + 1) % turnOrderLength;
      
      // Find next non-passed player in turn order
      while (attempts < turnOrderLength) {
        const playerId = gameState.turnOrder[nextPlayerIndex];
        const player = updatedPlayers.find(p => p.id === playerId);
        if (player && !player.hasPassed) {
          break;
        }
        nextPlayerIndex = (nextPlayerIndex + 1) % turnOrderLength;
        attempts++;
      }
      
      // If all passed, stay on current player
      if (attempts >= turnOrderLength) {
        nextPlayerIndex = gameState.currentPlayerIndex;
      }
    } else {
      // Normal round-robin for other phases
      nextPlayerIndex = (gameState.currentPlayerIndex + 1) % gameState.players.length;
    }

    // Get next player name for toast
    let nextPlayerName = 'Unknown';
    if (gameState.currentPhase === 'Action' && gameState.turnOrder.length > 0) {
      const nextPlayerId = gameState.turnOrder[nextPlayerIndex];
      const nextPlayerData = updatedPlayers.find(p => p.id === nextPlayerId);
      nextPlayerName = nextPlayerData?.name || 'Unknown';
    } else {
      nextPlayerName = gameState.players[nextPlayerIndex]?.name || 'Unknown';
    }

    saveToHistory('End turn');

    onUpdateGameState({
      players: updatedPlayers,
      currentPlayerIndex: nextPlayerIndex,
      currentTurnStartTime: null,
      turns: [...gameState.turns, newTurn],
    });

    // Check for slow turn warning
    const avgTurnTime = currentPlayerData.totalTurns > 0
      ? currentPlayerData.totalTimeMs / currentPlayerData.totalTurns
      : 0;
    
    if (avgTurnTime > 0 && turnDuration > avgTurnTime * 1.5) {
      toast.warning(`That was a long turn! (${formatTime(turnDuration)})`);
    } else if (gameState.currentPhase === 'Action' && allPlayersPassed(updatedPlayers)) {
      toast.info(`${currentPlayerData.name}'s turn ended. All players have passed!`);
    } else {
      toast.success(`${currentPlayerData.name}'s turn ended. ${nextPlayerName} is up!`);
    }
  };

  // Manually set a different player as current
  const handleSetCurrentPlayer = (playerIndex: number) => {
    // If a turn is in progress, end it first
    if (gameState.currentTurnStartTime) {
      handleEndTurn();
    }

    onUpdateGameState({
      currentPlayerIndex: playerIndex,
      currentTurnStartTime: null,
    });
  };

  // Increment round number
  const handleNextRound = useCallback(() => {
    // Capture VP snapshot for this round
    const vpSnapshot: Record<string, number> = {};
    gameState.players.forEach((p) => {
      vpSnapshot[p.id] = p.victoryPoints;
    });

    // Reset player pass states for new round
    const resetPlayers = resetPlayerPasses(gameState.players);

    saveToHistory(`Next round (${gameState.currentRound + 1})`);

    onUpdateGameState({
      currentRound: gameState.currentRound + 1,
      players: resetPlayers,
      currentPhase: 'Strategy',
      mecaxTaken: false,
      custodiansClaimed: false,
      agendaUnlocked: false,
      currentPlayerIndex: 0,
      currentTurnStartTime: null,
      vpHistory: [
        ...gameState.vpHistory,
        {
          roundNumber: gameState.currentRound + 1,
          playerVPs: vpSnapshot,
        },
      ],
    });

    toast.info(`Round ${gameState.currentRound + 1} started!`);
  }, [gameState.currentRound, gameState.players, gameState.vpHistory, onUpdateGameState, saveToHistory, toast]);

  // ===== PHASE FLOW HANDLERS =====

  // Update strategy card for a player
  const handleUpdateStrategyCard = useCallback((playerId: string, card: string) => {
    const updatedPlayers = gameState.players.map(p => 
      p.id === playerId ? { ...p, strategyCard: card } : p
    );
    
    onUpdateGameState({ players: updatedPlayers });
  }, [gameState.players, onUpdateGameState]);

  // Begin Action Phase after Strategy Phase
  const handleBeginActionPhase = useCallback(() => {
    if (!allStrategyCardsAssigned(gameState.players)) {
      toast.error('All players must be assigned strategy cards first!');
      return;
    }

    // If we were paused during Strategy assignment, finalize the pause now.
    const now = Date.now();
    const pauseDuration = (gameState.pauseStartTime && !gameState.isGameActive)
      ? Math.max(0, now - gameState.pauseStartTime)
      : 0;

    const newTurnOrder = deriveTurnOrder(gameState.players);
    const resetPlayers = resetPlayerPasses(gameState.players);

    saveToHistory('Begin Action Phase');
    // Apply phase change + resume (if paused) in one atomic update.
    const phaseElapsed = Math.max(0, (now - gameState.phaseStartTime) - pauseDuration);
    const updatedTimeByPhase = { ...gameState.timeByPhase };
    updatedTimeByPhase[gameState.currentPhase] += phaseElapsed;

    onUpdateGameState({
      currentPhase: 'Action',
      phaseStartTime: now,
      timeByPhase: updatedTimeByPhase,
      players: resetPlayers,
      turnOrder: newTurnOrder,
      currentPlayerIndex: 0, // Start with first player in turn order
      currentTurnStartTime: null,
      ...(pauseDuration > 0
        ? {
            isGameActive: true,
            totalPausedTimeMs: gameState.totalPausedTimeMs + pauseDuration,
            pauseStartTime: null,
          }
        : {}),
    });

    toast.success('Action Phase started! Turn order determined by strategy cards.');
  }, [gameState, onUpdateGameState, saveToHistory, toast]);

  // ============================================================================
  // API / CONTROLLER AUTOMATIONS (host-side)
  // ============================================================================
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const nextPhase = gameState.currentPhase;

    const currentActive = resolveActivePlayerIdFromState(gameState);
    const prevActive = prevActivePlayerIdRef.current;

    // 1) Clear strategy picks when entering the Strategy phase ("Pick Strategies").
    if (prevPhase !== 'Strategy' && nextPhase === 'Strategy') {
      const hadPicks = gameState.players.some((p) => Boolean(p.strategyCard));
      if (hadPicks) {
        saveToHistory('Clear strategy selections');
        onUpdateGameState({
          players: gameState.players.map((p) => ({ ...p, strategyCard: undefined })),
          currentTurnStartTime: null,
          turnOrder: [],
        });
        toast.info('Cleared strategy selections');

        prevPhaseRef.current = nextPhase;
        prevActivePlayerIdRef.current = currentActive;
        return;
      }
    }

    // 1b) Auto-pause the game timer during Strategy assignment.
    // This stops the overall timer while everyone is picking strategy cards.
    if (nextPhase === 'Strategy' && !allStrategyCardsAssigned(gameState.players)) {
      if (gameState.isGameActive && autoPausedForStrategyRoundRef.current !== gameState.currentRound) {
        autoPausedForStrategyRoundRef.current = gameState.currentRound;
        saveToHistory('Auto pause (Strategy assignment)');
        onUpdateGameState({
          isGameActive: false,
          pauseStartTime: Date.now(),
          currentTurnStartTime: null,
        });
        toast.info('Paused during Strategy assignment');

        prevPhaseRef.current = nextPhase;
        prevActivePlayerIdRef.current = currentActive;
        return;
      }
    }

    // 2) Auto-begin Action phase when all strategy cards are assigned (including via API).
    if (nextPhase === 'Strategy' && allStrategyCardsAssigned(gameState.players)) {
      if (autoBeganActionRoundRef.current !== gameState.currentRound) {
        autoBeganActionRoundRef.current = gameState.currentRound;
        handleBeginActionPhase();

        prevPhaseRef.current = nextPhase;
        prevActivePlayerIdRef.current = currentActive;
        return;
      }
    }

    // 3) Auto-start turn timer when the active player changes during Action (e.g. API turn/end).
    const activeChanged = Boolean(prevActive && currentActive && prevActive !== currentActive);
    const stayedInAction = prevPhase === 'Action' && nextPhase === 'Action';

    // Also auto-start the first turn when Strategy -> Action begins.
    const enteredAction = prevPhase !== 'Action' && nextPhase === 'Action';

    if ((enteredAction || (stayedInAction && activeChanged)) && !gameState.currentTurnStartTime && currentActive) {
      handleStartTurn();
    }

    // 4) Auto-proceed to Status phase when all players have passed in Action.
    // This should work both for UI-driven passes and API/controller updates.
    if (nextPhase === 'Action' && allPlayersPassed(gameState.players)) {
      if (autoProceededToStatusRoundRef.current !== gameState.currentRound) {
        autoProceededToStatusRoundRef.current = gameState.currentRound;

        const now = Date.now();
        const phaseElapsed = now - gameState.phaseStartTime;
        const updatedTimeByPhase = { ...gameState.timeByPhase };
        updatedTimeByPhase[gameState.currentPhase] += phaseElapsed;

        saveToHistory('Auto proceed to Status Phase (all passed)');
        onUpdateGameState({
          currentPhase: 'Status',
          phaseStartTime: now,
          timeByPhase: updatedTimeByPhase,
          currentTurnStartTime: null,
        });

        toast.info('All players passed — proceeding to Status Phase');

        prevPhaseRef.current = 'Status';
        prevActivePlayerIdRef.current = resolveActivePlayerIdFromState({
          ...gameState,
          currentPhase: 'Status',
        });
        return;
      }
    }

    prevPhaseRef.current = nextPhase;
    prevActivePlayerIdRef.current = currentActive;
  }, [gameState, handleBeginActionPhase, handleStartTurn, onUpdateGameState, saveToHistory, toast]);

  // Player passes in Action Phase
  const handlePass = useCallback(() => {
    const updatedPlayers = gameState.players.map(p =>
      p.id === currentPlayer.id ? { ...p, hasPassed: true } : p
    );

    // End current turn if active
    if (gameState.currentTurnStartTime) {
      const now = Date.now();
      const turnDuration = now - gameState.currentTurnStartTime;

      // Create turn record
      const newTurn: Turn = {
        id: `turn_${now}_${Math.random()}`,
        playerId: currentPlayer.id,
        roundNumber: gameState.currentRound,
        phase: gameState.currentPhase,
        startTime: gameState.currentTurnStartTime,
        endTime: now,
        durationMs: turnDuration,
      };

      // Update player stats
      const playerIndex = gameState.players.findIndex(p => p.id === currentPlayer.id);
      updatedPlayers[playerIndex] = {
        ...updatedPlayers[playerIndex],
        totalTurns: updatedPlayers[playerIndex].totalTurns + 1,
        totalTimeMs: updatedPlayers[playerIndex].totalTimeMs + turnDuration,
        timeByPhase: {
          ...updatedPlayers[playerIndex].timeByPhase,
          [gameState.currentPhase]: updatedPlayers[playerIndex].timeByPhase[gameState.currentPhase] + turnDuration,
        },
      };

      // Find next active player
      const nextIndex = getNextActivePlayerIndex({ ...gameState, players: updatedPlayers });

      saveToHistory(`${currentPlayer.name} passed`);

      onUpdateGameState({
        players: updatedPlayers,
        currentPlayerIndex: nextIndex >= 0 ? nextIndex : gameState.currentPlayerIndex,
        currentTurnStartTime: null,
        turns: [...gameState.turns, newTurn],
      });

      toast.warning(`${currentPlayer.name} has passed!`);
      
      // Check if all players have passed
      if (allPlayersPassed(updatedPlayers)) {
        setTimeout(() => {
          toast.info('All players have passed! Ready to proceed to Status Phase.');
        }, 500);
      }
    } else {
      // No active turn, just mark as passed
      saveToHistory(`${currentPlayer.name} passed`);
      
      onUpdateGameState({
        players: updatedPlayers,
      });

      toast.warning(`${currentPlayer.name} has passed!`);
    }
  }, [gameState, currentPlayer, onUpdateGameState, saveToHistory, toast]);

  // ============================================================================
  // HARDWARE CONTROLLER INTEGRATION
  // ============================================================================

  // Hardware bridge callbacks
  const handleHardwareAdvanceTurn = useCallback(({ controllerId, playerSlot, playerId }: { controllerId: string; playerSlot?: number; playerId?: string | null }) => {
    console.log('[Hardware] ADVANCE_TURN received:', { controllerId, playerSlot, playerId });

    // Resolve playerId from bindings if needed
    const binding = controllerBindings[controllerId ?? ''];
    const mappedPlayerId = playerId || binding?.[playerSlot ?? -1];

    if (!mappedPlayerId) {
      console.warn('[Hardware] Could not resolve playerId for button press');
      return;
    }

    // Get current active player ID
    const activePlayerId = getCurrentPlayer()?.id;

    // Only advance turn if the button press is from the active player
    if (mappedPlayerId === activePlayerId) {
      console.log('[Hardware] Button press matches active player, advancing turn');
      
      // If turn is already started, end it. Otherwise, start it.
      if (gameState.currentTurnStartTime) {
        handleEndTurn();
      } else {
        handleStartTurn();
      }
    } else {
      console.log('[Hardware] Button press from non-active player, ignoring', {
        buttonPlayerId: mappedPlayerId,
        activePlayerId,
      });
    }
  }, [controllerBindings, gameState.currentTurnStartTime, getCurrentPlayer, handleEndTurn, handleStartTurn]);

  const handleHardwarePass = useCallback(({ controllerId, playerSlot, playerId }: { controllerId: string; playerSlot?: number; playerId?: string | null }) => {
    console.log('[Hardware] PASS received:', { controllerId, playerSlot, playerId });

    // Resolve playerId from bindings
    const binding = controllerBindings[controllerId ?? ''];
    const mappedPlayerId = playerId || binding?.[playerSlot ?? -1];

    if (!mappedPlayerId) {
      console.warn('[Hardware] Could not resolve playerId for PASS');
      return;
    }

    // Get current active player ID
    const activePlayerId = getCurrentPlayer()?.id;

    // Only allow pass if it's from the active player
    if (mappedPlayerId === activePlayerId) {
      console.log('[Hardware] PASS from active player, executing pass');
      handlePass();
    } else {
      console.log('[Hardware] PASS from non-active player, ignoring');
    }
  }, [controllerBindings, getCurrentPlayer, handlePass]);

  const handleControllerBound = useCallback((controllerId: string, playerBindings: Record<number, string>) => {
    console.log('[Hardware] Controller bound:', controllerId, playerBindings);
    
    // Update using the persistent hook
    controllerBindingsHook.saveBindings({
      ...controllerBindings,
      [controllerId]: playerBindings,
    });

    saveToHistory(`Controller bound (${controllerId})`);

    toast.success(`Controller ${controllerId} bound to players`);
  }, [toast, controllerBindings, controllerBindingsHook, saveToHistory]);

  // Use hardware bridge hook
  const { isConnected: hardwareConnected } = useHardwareBridge({
    onAdvanceTurn: handleHardwareAdvanceTurn,
    onPass: handleHardwarePass,
    onControllerBound: handleControllerBound,
    enabled: hardwareEnabled,
  });

  // Register controller binding
  const handleBindController = useCallback((controllerId: string, playerBindings: Record<number, string>) => {
    controllerBindingsHook.saveBindings({
      ...controllerBindings,
      [controllerId]: playerBindings,
    });
  }, [controllerBindings, controllerBindingsHook]);

  // ============================================================================
  // END HARDWARE CONTROLLER INTEGRATION
  // ============================================================================

  // Proceed to Status Phase
  const handleProceedToStatus = useCallback(() => {
    if (!allPlayersPassed(gameState.players)) {
      toast.error('Not all players have passed yet!');
      return;
    }

    saveToHistory('Proceed to Status Phase');
    handlePhaseChange('Status');
    onUpdateGameState({ currentTurnStartTime: null });
    
    toast.success('Status Phase started!');
  }, [gameState.players, saveToHistory, handlePhaseChange, onUpdateGameState, toast]);

  // Toggle Mecatol Rex / Custodians
  const handleToggleMecaxCustodians = useCallback(() => {
    const newValue = !gameState.custodiansClaimed;
    
    onUpdateGameState({
      mecaxTaken: newValue,
      custodiansClaimed: newValue,
      agendaUnlocked: newValue,
    });

    if (newValue) {
      toast.success('Mecatol Rex controlled & Custodians claimed! Agenda Phase unlocked.');
    } else {
      toast.info('Mecatol/Custodians reset. Agenda Phase locked.');
    }
  }, [gameState.custodiansClaimed, onUpdateGameState, toast]);

  // Proceed to Agenda Phase
  const handleProceedToAgenda = useCallback(() => {
    if (!gameState.agendaUnlocked) {
      toast.error('Agenda Phase not unlocked! Need Mecatol Rex & Custodians.');
      return;
    }

    saveToHistory('Proceed to Agenda Phase');
    handlePhaseChange('Agenda');
    
    toast.success('Agenda Phase started!');
  }, [gameState.agendaUnlocked, saveToHistory, handlePhaseChange, toast]);

  // Add agenda
  const handleAddAgenda = useCallback((title: string, type: 'Law' | 'Directive' | 'Other', result: string) => {
    const newAgenda: Agenda = {
      id: `agenda_${Date.now()}_${Math.random()}`,
      roundNumber: gameState.currentRound,
      title,
      type,
      result,
      timestamp: Date.now(),
    };

    onUpdateGameState({
      agendas: [...gameState.agendas, newAgenda],
    });

    toast.success(`Agenda "${title}" added!`);
  }, [gameState.currentRound, gameState.agendas, onUpdateGameState, toast]);

  // End Agenda Phase and start next round
  const handleEndAgendaPhase = useCallback(() => {
    // Capture VP snapshot
    const vpSnapshot: Record<string, number> = {};
    gameState.players.forEach((p) => {
      vpSnapshot[p.id] = p.victoryPoints;
    });

    // Reset phase flow state for new round
    const resetPlayers = resetPlayerPasses(gameState.players);

    saveToHistory(`End Agenda / Start Round ${gameState.currentRound + 1}`);
    handlePhaseChange('Strategy');

    onUpdateGameState({
      currentRound: gameState.currentRound + 1,
      players: resetPlayers,
      mecaxTaken: false,
      custodiansClaimed: false,
      agendaUnlocked: false,
      currentPlayerIndex: 0,
      currentTurnStartTime: null,
      vpHistory: [
        ...gameState.vpHistory,
        {
          roundNumber: gameState.currentRound + 1,
          playerVPs: vpSnapshot,
        },
      ],
    });

    toast.info(`Round ${gameState.currentRound + 1} started!`);
  }, [gameState, onUpdateGameState, saveToHistory, handlePhaseChange, toast]);

  // Start next round from Status Phase (skip Agenda)
  const handleNextRoundFromStatus = useCallback(() => {
    // Capture VP snapshot
    const vpSnapshot: Record<string, number> = {};
    gameState.players.forEach((p) => {
      vpSnapshot[p.id] = p.victoryPoints;
    });

    // Reset phase flow state for new round
    const resetPlayers = resetPlayerPasses(gameState.players);

    saveToHistory(`Start Round ${gameState.currentRound + 1}`);
    handlePhaseChange('Strategy');

    onUpdateGameState({
      currentRound: gameState.currentRound + 1,
      players: resetPlayers,
      mecaxTaken: false,
      custodiansClaimed: false,
      agendaUnlocked: false,
      currentPlayerIndex: 0,
      currentTurnStartTime: null,
      vpHistory: [
        ...gameState.vpHistory,
        {
          roundNumber: gameState.currentRound + 1,
          playerVPs: vpSnapshot,
        },
      ],
    });

    toast.info(`Round ${gameState.currentRound + 1} started!`);
  }, [gameState, onUpdateGameState, saveToHistory, handlePhaseChange, toast]);

  // Handle objective selection from library
  const handleObjectiveSelected = useCallback((objectiveCard: ObjectiveCard) => {
    if (objectiveLibraryContext.mode === 'score' && objectiveLibraryContext.playerId) {
      // Score this objective for the player
      const objective = {
        playerId: objectiveLibraryContext.playerId,
        type: objectiveCard.type === 'Secret' ? 'secret' as const : 'public' as const,
        name: objectiveCard.name,
        vpValue: objectiveCard.vp,
        roundScored: gameState.currentRound,
      };
      handleAddObjective(objective);
      setShowObjectiveLibrary(false);
      toast.success(`${objectiveCard.name} scored!`);
      return;
    }

    if (objectiveLibraryContext.mode === 'browse' || objectiveLibraryContext.mode === 'reveal') {
      const relay = gameState.objectiveRelay ?? { revealedObjectives: [], scoreRequests: [] };
      const objectiveType = objectiveCard.type === 'Secret' ? 'secret' as const : 'public' as const;
      const alreadyRevealed = relay.revealedObjectives.some((o) => o.objectiveName === objectiveCard.name);
      const nextRevealed = alreadyRevealed
        ? relay.revealedObjectives.filter((o) => o.objectiveName !== objectiveCard.name)
        : [...relay.revealedObjectives, { objectiveName: objectiveCard.name, vpValue: objectiveCard.vp, type: objectiveType }];

      onUpdateGameState({
        objectiveRelay: {
          ...relay,
          revealedObjectives: nextRevealed,
        },
      });

      toast.info(alreadyRevealed ? `Hidden: ${objectiveCard.name}` : `Revealed: ${objectiveCard.name}`);
    }
  }, [objectiveLibraryContext, gameState, onUpdateGameState, toast]);

  // Add a new objective for a player
  const handleAddObjective = (
    objective: Omit<Objective, 'id' | 'timestamp'>
  ) => {
    const newObjective: Objective = {
      ...objective,
      id: `obj_${Date.now()}_${Math.random()}`,
      timestamp: Date.now(),
    };

    const updatedPlayers = [...gameState.players];
    const playerIndex = updatedPlayers.findIndex(
      (p) => p.id === objective.playerId
    );

    if (playerIndex !== -1) {
      const player = updatedPlayers[playerIndex];
      updatedPlayers[playerIndex] = {
        ...player,
        victoryPoints: player.victoryPoints + objective.vpValue,
        publicObjectivesScored:
          objective.type === 'public'
            ? player.publicObjectivesScored + 1
            : player.publicObjectivesScored,
        secretObjectivesScored:
          objective.type === 'secret'
            ? player.secretObjectivesScored + 1
            : player.secretObjectivesScored,
      };

      // Update VP history for current round
      const updatedVPHistory = [...gameState.vpHistory];
      const currentRoundEntry = updatedVPHistory.find(
        (entry) => entry.roundNumber === gameState.currentRound
      );
      if (currentRoundEntry) {
        currentRoundEntry.playerVPs[player.id] = player.victoryPoints + objective.vpValue;
      }

      onUpdateGameState({
        players: updatedPlayers,
        objectives: [...gameState.objectives, newObjective],
        vpHistory: updatedVPHistory,
      });
    }
  };

  // Adjust VP by a given amount (for quick +/- buttons)
  const handleAdjustVP = useCallback((playerId: string, amount: number) => {
    const updatedPlayers = [...gameState.players];
    const playerIndex = updatedPlayers.findIndex((p) => p.id === playerId);

    if (playerIndex !== -1) {
      const player = updatedPlayers[playerIndex];
      const newVP = Math.max(0, player.victoryPoints + amount);
      
      saveToHistory(`Adjusted ${player.name} VP by ${amount > 0 ? '+' : ''}${amount}`);
      
      updatedPlayers[playerIndex] = {
        ...player,
        victoryPoints: newVP,
      };

      // Update VP history for current round
      const updatedVPHistory = [...gameState.vpHistory];
      const currentRoundEntry = updatedVPHistory.find(
        (entry) => entry.roundNumber === gameState.currentRound
      );
      if (currentRoundEntry) {
        currentRoundEntry.playerVPs[player.id] = newVP;
      }

      onUpdateGameState({
        players: updatedPlayers,
        vpHistory: updatedVPHistory,
      });

      toast.info(`${player.name}: ${player.victoryPoints} → ${newVP} VP`);
    }
  }, [gameState.players, gameState.vpHistory, gameState.currentRound, onUpdateGameState, saveToHistory, toast]);

  // Add a battle record
  const handleAddBattle = (battle: Omit<Battle, 'id' | 'timestamp'>) => {
    const newBattle: Battle = {
      ...battle,
      id: `battle_${Date.now()}_${Math.random()}`,
      timestamp: Date.now(),
    };

    onUpdateGameState({
      battles: [...gameState.battles, newBattle],
    });
  };

  // Import game state
  const handleImportGame = (importedState: GameState) => {
    onUpdateGameState(importedState);
  };

  // Toggle start/end turn (for keyboard shortcut)
  const handleToggleTurn = useCallback(() => {
    if (gameState.currentTurnStartTime) {
      handleEndTurn();
    } else {
      handleStartTurn();
    }
  }, [gameState.currentTurnStartTime]);

  // Tab navigation
  const tabs: TabView[] = ['tracker', 'battles', 'analytics', 'rounds', 'log', 'history', 'data'];
  const handleNextTab = useCallback(() => {
    const currentIndex = tabs.indexOf(activeTab);
    const nextIndex = (currentIndex + 1) % tabs.length;
    setActiveTab(tabs[nextIndex]);
    toast.info(`Switched to ${tabs[nextIndex]} tab`);
  }, [activeTab, toast]);

  const handlePrevTab = useCallback(() => {
    const currentIndex = tabs.indexOf(activeTab);
    const prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    setActiveTab(tabs[prevIndex]);
    toast.info(`Switched to ${tabs[prevIndex]} tab`);
  }, [activeTab, toast]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onStartEndTurn: handleToggleTurn,
    onNextTab: handleNextTab,
    onPrevTab: handlePrevTab,
    onNextRound: handleNextRound,
    onToggleMetrics: () => {
      setShowMetrics((prev) => !prev);
      toast.info(showMetrics ? 'Metrics hidden' : 'Metrics shown');
    },
    onUndo: handleUndo,
    onQuickRef: () => setShowQuickRef(true),
    onRulebook: () => setShowRulebook(true),
  }, activeTab === 'tracker'); // Only enable on tracker tab

  const selectedPlayer = selectedPlayerId
    ? gameState.players.find((p) => p.id === selectedPlayerId)
    : null;

  const totalTableTime = gameState.players.reduce(
    (sum, p) => sum + p.totalTimeMs,
    0
  );

  const fetchServerMetrics = useCallback(async () => {
    const bridgeUrl = import.meta.env.VITE_HARDWARE_BRIDGE_API || 'http://localhost:3001';
    setServerMetricsLoading(true);
    setServerMetricsError(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (diagnosticsToken.trim()) headers['x-diagnostics-token'] = diagnosticsToken.trim();

      const response = await fetch(`${bridgeUrl}/api/metrics`, { headers });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const msg = (data && (data.error || data.message)) || `HTTP ${response.status}`;
        setServerMetrics(null);
        setServerMetricsError(msg);
        return;
      }

      setServerMetrics(data);
    } catch (err) {
      setServerMetrics(null);
      setServerMetricsError((err as Error).message);
    } finally {
      setServerMetricsLoading(false);
    }
  }, [diagnosticsToken]);

  useEffect(() => {
    if (!showMetrics) return;
    if (!roomCode) return; // host-only
    fetchServerMetrics();
  }, [showMetrics, roomCode, fetchServerMetrics]);

  const speakerPlayer = gameState.speakerPlayerId
    ? gameState.players.find((p) => p.id === gameState.speakerPlayerId)
    : undefined;

  const objectiveRelay = gameState.objectiveRelay ?? { revealedObjectives: [], scoreRequests: [] };
  const pendingObjectiveRequests = objectiveRelay.scoreRequests.filter((r) => r.status === 'pending');

  const handleRejectObjectiveRequest = useCallback((requestId: string) => {
    const relay = gameState.objectiveRelay ?? { revealedObjectives: [], scoreRequests: [] };
    const nextRequests = relay.scoreRequests.map((r) =>
      r.id === requestId ? { ...r, status: 'rejected' as const, decidedAt: Date.now() } : r
    );
    onUpdateGameState({
      objectiveRelay: {
        ...relay,
        scoreRequests: nextRequests,
      },
    });
  }, [gameState.objectiveRelay, onUpdateGameState]);

  const handleApproveObjectiveRequest = useCallback((requestId: string) => {
    const relay = gameState.objectiveRelay ?? { revealedObjectives: [], scoreRequests: [] };
    const req = relay.scoreRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') return;

    const objective = {
      playerId: req.playerId,
      type: req.type,
      name: req.objectiveName,
      vpValue: req.vpValue,
      roundScored: gameState.currentRound,
    };

    handleAddObjective(objective);

    const nextRequests = relay.scoreRequests.map((r) =>
      r.id === requestId ? { ...r, status: 'approved' as const, decidedAt: Date.now() } : r
    );
    onUpdateGameState({
      objectiveRelay: {
        ...relay,
        scoreRequests: nextRequests,
      },
    });
  }, [gameState, handleAddObjective, onUpdateGameState]);

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div
        className="ns-panel ns-fade-in"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <div>
          <img 
            src="/9224dbde-3065-4484-8d40-f953c290859f.png" 
            alt="Nightfall Sovereigns" 
            style={{ 
              height: '60px', 
              marginBottom: '10px',
              filter: 'drop-shadow(0 0 15px rgba(251, 191, 36, 0.3))'
            }} 
          />
          <div style={{ fontSize: '18px', marginBottom: '10px', color: '#e5e7eb' }}>
            <strong>Round:</strong> {gameState.currentRound} |{' '}
            <strong>Total Time:</strong> {formatTime(totalGameTimeMs)}
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
            marginBottom: '10px',
            color: '#e5e7eb',
          }}>
            <div style={{ fontSize: '14px' }}>
              <strong>Speaker:</strong>{' '}
              <span style={{ color: speakerPlayer?.color || '#9ca3af' }}>
                {speakerPlayer ? speakerPlayer.name : '—'}
              </span>
            </div>
            <select
              value={gameState.speakerPlayerId ?? ''}
              onChange={(e) => {
                const next = e.target.value;
                onUpdateGameState({ speakerPlayerId: next ? next : null });
              }}
              style={{
                backgroundColor: '#0b1020',
                color: '#e5e7eb',
                border: '1px solid var(--ns-border-subtle)',
                borderRadius: '8px',
                padding: '8px 10px',
                fontSize: '14px',
                cursor: 'pointer',
              }}
              aria-label="Set speaker"
            >
              <option value="">— No speaker —</option>
              {gameState.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => onUpdateGameState({ speakerPlayerId: null })}
              className="ns-button ns-button--ghost"
              style={{ padding: '8px 10px', fontSize: '0.875rem' }}
              disabled={!gameState.speakerPlayerId}
              title="Clear speaker"
            >
              Clear
            </button>
          </div>

          <PhaseSelector
            currentPhase={gameState.currentPhase}
            onPhaseChange={handlePhaseChange}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'stretch', minWidth: '320px' }}>
          {/* Primary row: the two actions that change game state */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
            <button
              onClick={handleNextRound}
              className="ns-button ns-button--primary ns-glow"
              style={{ fontSize: '0.95rem' }}
            >
              ▶ Next Round
            </button>
            <button
              onClick={() => setShowEndGameModal(true)}
              className="ns-button ns-button--warning"
            >
              🏁 End Game
            </button>
          </div>

          {/* Utilities row: non-destructive helpers, plus New Game behind a visual divider */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingTop: '10px',
              borderTop: '1px solid var(--ns-border-subtle)',
            }}
          >
            <button
              onClick={() => {
                setObjectiveLibraryContext({ playerId: null, mode: 'reveal' });
                setShowObjectiveLibrary(true);
              }}
              className="ns-button"
            >
              📜 Objectives
            </button>
            <button
              onClick={() => setShowMetrics(!showMetrics)}
              className="ns-button"
            >
              {showMetrics ? '👁️ Hide' : '📊'} Metrics
            </button>
            <button
              onClick={handleUndo}
              disabled={history.length === 0}
              className="ns-button ns-button--ghost"
              title="Undo last action (Ctrl+Z)"
            >
              ↶ Undo ({history.length})
            </button>
            <button
              onClick={() => setShowQuickRef(true)}
              className="ns-button ns-button--ghost"
              title="Quick Reference (F1)"
            >
              📚 Reference
            </button>
            <button
              onClick={() => setShowRulebook(true)}
              className="ns-button ns-button--ghost"
              title="Rulebook (F2)"
            >
              📖 Rulebook
            </button>
            <span
              aria-hidden="true"
              style={{
                width: '1px',
                alignSelf: 'stretch',
                background: 'var(--ns-border-subtle)',
                margin: '0 4px',
              }}
            />
            {onOpenLogin && (
              <button
                onClick={onOpenLogin}
                className="ns-button ns-button--ghost"
                title={auth?.user ? 'Signed in — manage account' : 'Sign in to claim games & track legacy stats'}
                style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {auth?.user
                  ? `● ${auth.profile?.display_name ?? auth.user.email}`
                  : '○ Sign In'}
              </button>
            )}
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Are you sure you want to start a new game? Current game will be lost.'
                  )
                ) {
                  onNewGame();
                }
              }}
              className="ns-button ns-button--danger"
              title="Discard the current game and return to mode selection"
            >
              🔄 New Game
            </button>
          </div>
        </div>
      </div>


      {/* Objective Relay */}
      <div
        className="ns-panel"
        style={{
          marginBottom: '20px',
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ color: '#e5e7eb', fontWeight: 700 }}>
            Objective Relay
          </div>
          <div style={{ color: '#9ca3af', fontSize: '13px' }}>
            Tap objectives in the library to reveal/hide.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 360px' }}>
            <div style={{ color: '#a78bfa', fontWeight: 700, marginBottom: '6px' }}>Revealed</div>
            {objectiveRelay.revealedObjectives.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No objectives revealed.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {objectiveRelay.revealedObjectives.map((o) => (
                  <div key={o.objectiveName} style={{ color: '#e5e7eb', fontSize: '13px' }}>
                    {o.objectiveName} <span style={{ color: '#9ca3af' }}>({o.vpValue} VP, {o.type})</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ flex: '1 1 460px' }}>
            <div style={{ color: '#14b8a6', fontWeight: 700, marginBottom: '6px' }}>Pending Requests</div>
            {pendingObjectiveRequests.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '13px' }}>No pending requests.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pendingObjectiveRequests.map((r) => {
                  const player = gameState.players.find((p) => p.id === r.playerId);
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--ns-border-subtle)',
                        backgroundColor: 'rgba(11, 16, 32, 0.6)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ color: '#e5e7eb', fontSize: '13px' }}>
                        <span style={{ color: player?.color || '#9ca3af', fontWeight: 700 }}>{player?.name || r.playerId}</span>
                        {' '}requested{' '}
                        <span style={{ fontWeight: 700 }}>{r.objectiveName}</span>
                        <span style={{ color: '#9ca3af' }}> ({r.vpValue} VP, {r.type})</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleApproveObjectiveRequest(r.id)}
                          className="ns-button ns-button--primary"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleRejectObjectiveRequest(r.id)}
                          className="ns-button ns-button--ghost"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="hud-tabs">
        {([
          { id: 'tracker', label: 'Play', hint: 'Turn tracker & phase controls' },
          { id: 'battles', label: 'Battles', hint: 'Log and simulate battles' },
          { id: 'analytics', label: 'Analytics', hint: 'Charts and time metrics' },
          { id: 'rounds', label: 'Rounds', hint: 'Per-round summaries' },
          { id: 'log', label: 'Log', hint: 'Full action history' },
          { id: 'history', label: 'History', hint: 'Legacy games & claim your slots' },
          { id: 'data', label: 'Save / Load', hint: 'Export / import game data' },
        ] as { id: TabView; label: string; hint: string }[]).map(({ id: tab, label, hint }) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            title={hint}
            className={`hud-tab${activeTab === tab ? ' hud-tab--active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tracker Tab */}
      {activeTab === 'tracker' && (
        <>
          {/* Objective Notifications */}
          {getCurrentPlayer() && (
            <ObjectiveNotifications
              player={getCurrentPlayer()}
              gameState={gameState}
              onScoreObjective={(objective) => {
                // Add objective to current player's scored objectives
                const currentPlayer = getCurrentPlayer();
                if (currentPlayer) {
                  handleAddObjective({
                    type: objective.type,
                    name: objective.name,
                    vpValue: objective.vpValue,
                    roundScored: gameState.currentRound,
                    playerId: currentPlayer.id,
                  } as any);
                }
              }}
            />
          )}

          {/* Hardware Controller Panel */}
          <HardwareControllerPanel
            players={gameState.players}
            controllerBindings={controllerBindings}
            onBindController={handleBindController}
            hardwareEnabled={hardwareEnabled}
            onToggleHardware={setHardwareEnabled}
            hardwareConnected={hardwareConnected}
            onExportBindings={controllerBindingsHook.exportBindings}
            onImportBindings={controllerBindingsHook.importBindings}
            onClearBindings={controllerBindingsHook.clearBindings}
            roomCode={roomCode}
            activePlayerId={getCurrentPlayer()?.id}
          />

          {/* Quick Stats moved into the Metrics panel; Action Log moved into the Log tab. */}

          <PhaseChecklistPanel
            gameState={gameState}
            onUpdateGameState={onUpdateGameState}
          />

          {/* Phase-Specific Panels */}
          
          {/* STRATEGY PHASE PANEL */}
          {gameState.currentPhase === 'Strategy' && (
            <StrategyPhasePanel
              players={gameState.players}
              onUpdateStrategyCard={handleUpdateStrategyCard}
              onBeginActionPhase={handleBeginActionPhase}
            />
          )}

          {/* ACTION PHASE PANEL */}
          {gameState.currentPhase === 'Action' && (
            <>
              {/* Turn Controls */}
              <div
                className="ns-panel"
                style={{
                  marginBottom: '20px',
                  border: `2px solid ${currentPlayer.color}`,
                  boxShadow: `var(--ns-shadow-panel), 0 0 25px ${currentPlayer.color}60`,
                }}
              >
                <h2 style={{ 
                  marginTop: 0,
                  color: 'var(--ns-text-main)',
                  fontSize: '1.4rem',
                  fontWeight: '600',
                  letterSpacing: '0.02em'
                }}>
                  Current Player: <span style={{ color: currentPlayer.color, textShadow: `0 0 12px ${currentPlayer.color}80` }}>{currentPlayer.name}</span> <span style={{ color: 'var(--ns-text-muted)', fontSize: '1rem' }}>({currentPlayer.faction})</span>
                  {currentPlayer.hasPassed && <span style={{ color: 'var(--ns-accent-gold)', marginLeft: '10px', fontSize: '0.9rem' }}>✓ PASSED</span>}
                </h2>
                <div style={{ fontSize: '24px', marginBottom: '15px', color: '#e5e7eb' }}>
                  {gameState.currentTurnStartTime ? (
                    <>
                      <strong style={{ color: '#fbbf24' }}>Turn Time:</strong> {formatTime(currentTurnTimeMs)}
                    </>
                  ) : (
                    <span style={{ color: '#6b7280' }}>Turn not started</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {!gameState.currentTurnStartTime ? (
                    <button
                      onClick={handleStartTurn}
                      disabled={currentPlayer.hasPassed}
                      className="ns-button ns-button--success"
                      style={{ padding: '15px 30px', fontSize: '18px' }}
                    >
                      ▶ Start Turn
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handleEndTurn}
                        className="ns-button ns-button--danger"
                        style={{ padding: '15px 30px', fontSize: '18px' }}
                      >
                        ■ End Turn
                      </button>
                      <button
                        onClick={handlePass}
                        disabled={currentPlayer.hasPassed}
                        className="ns-button ns-button--warning"
                        style={{ padding: '15px 30px', fontSize: '18px' }}
                      >
                        ⏸ Pass
                      </button>
                    </>
                  )}
                </div>

                {/* Show proceed button when all passed */}
                {allPlayersPassed(gameState.players) && (
                  <div style={{ marginTop: '20px', padding: '15px', backgroundColor: '#1e3a8a', borderRadius: '8px' }}>
                    <p style={{ margin: '0 0 10px 0', fontSize: '16px', color: '#93c5fd' }}>
                      All players have passed!
                    </p>
                    <button
                      onClick={handleProceedToStatus}
                      style={{
                        padding: '12px 24px',
                        fontSize: '16px',
                        cursor: 'pointer',
                        backgroundColor: '#2563eb',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        fontWeight: '600',
                        transition: 'all 0.2s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#1d4ed8';
                        e.currentTarget.style.boxShadow = '0 0 20px rgba(37, 99, 235, 0.5)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#2563eb';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    >
                      Proceed to Status Phase →
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* STATUS PHASE PANEL */}
          {gameState.currentPhase === 'Status' && (
            <StatusPhasePanel
              mecaxTaken={gameState.mecaxTaken}
              custodiansClaimed={gameState.custodiansClaimed}
              agendaUnlocked={gameState.agendaUnlocked}
              onToggleMecaxCustodians={handleToggleMecaxCustodians}
              onProceedToAgenda={handleProceedToAgenda}
              onNextRound={handleNextRoundFromStatus}
            />
          )}

          {/* AGENDA PHASE PANEL */}
          {gameState.currentPhase === 'Agenda' && (
            <AgendaPhasePanel
              currentRound={gameState.currentRound}
              agendas={gameState.agendas}
              onAddAgenda={handleAddAgenda}
              onEndAgendaPhase={handleEndAgendaPhase}
            />
          )}

      {/* Metrics Section */}
      {showMetrics && (
        <div
          style={{
            padding: '20px',
            backgroundColor: '#0b1020',
            border: '1px solid #374151',
            borderRadius: '8px',
            marginBottom: '20px',
          }}
        >
          <h2 style={{ marginTop: 0, color: '#e5e7eb' }}>Game Metrics</h2>

          {/* Quick Stats Dashboard */}
          <div style={{ marginBottom: '16px' }}>
            <QuickStats gameState={gameState} />
          </div>

          {/* Host-only Server Metrics */}
          {roomCode && (
            <div style={{
              backgroundColor: '#111827',
              border: '1px solid #374151',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '16px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ color: '#fbbf24', fontWeight: 700 }}>
                  Server Metrics
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    value={diagnosticsToken}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDiagnosticsToken(value);
                      try {
                        sessionStorage.setItem('diagnosticsToken', value);
                      } catch {
                        // ignore
                      }
                    }}
                    placeholder="Diagnostics token (prod only)"
                    style={{
                      padding: '6px 10px',
                      backgroundColor: '#0f1419',
                      border: '1px solid #374151',
                      borderRadius: '6px',
                      color: '#e5e7eb',
                      fontSize: '12px',
                      minWidth: '220px',
                    }}
                  />
                  <button
                    onClick={fetchServerMetrics}
                    disabled={serverMetricsLoading}
                    className="ns-button"
                    style={{ fontSize: '0.85rem' }}
                  >
                    {serverMetricsLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>
              </div>

              {serverMetricsError && (
                <div style={{ marginTop: '10px', color: '#fca5a5', fontSize: '12px' }}>
                  {serverMetricsError}
                </div>
              )}

              {serverMetrics && (
                <div style={{
                  marginTop: '10px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '10px',
                  color: '#cbd5e1',
                  fontSize: '12px',
                }}>
                  <div><strong>Uptime:</strong> {serverMetrics.uptimeSeconds ?? '—'}s</div>
                  <div><strong>Requests:</strong> {serverMetrics.requestsTotal ?? '—'}</div>
                  <div><strong>5xx:</strong> {serverMetrics.errors5xxTotal ?? '—'}</div>
                  <div><strong>p95:</strong> {serverMetrics.latencyMs?.p95 ?? '—'}ms</div>
                  <div><strong>Avg:</strong> {serverMetrics.latencyMs?.avg ? Math.round(serverMetrics.latencyMs.avg) : '—'}ms</div>
                  <div><strong>Commit:</strong> {serverMetrics.railway?.gitCommitSha ? String(serverMetrics.railway.gitCommitSha).slice(0, 7) : '—'}</div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: '15px', color: '#9ca3af' }}>
            <strong style={{ color: '#fbbf24' }}>Total Game Time:</strong> {formatTime(totalGameTimeMs)}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#1f2937', color: 'white' }}>
                <th style={{ padding: '10px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Player</th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  Total Time
                </th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  Avg Turn
                </th>
                <th style={{ padding: '10px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                  % of Table Time
                </th>
              </tr>
            </thead>
            <tbody>
              {gameState.players.map((player) => {
                const percentage =
                  totalTableTime > 0
                    ? ((player.totalTimeMs / totalTableTime) * 100).toFixed(1)
                    : '0.0';
                const avgTurn =
                  player.totalTurns > 0
                    ? player.totalTimeMs / player.totalTurns
                    : 0;

                return (
                  <tr key={player.id} style={{ backgroundColor: '#111827' }}>
                    <td style={{ padding: '10px', borderBottom: '1px solid #374151', color: '#e5e7eb' }}>
                      {player.name}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#9ca3af',
                      }}
                    >
                      {formatTime(player.totalTimeMs)}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#9ca3af',
                      }}
                    >
                      {formatTime(avgTurn)}
                    </td>
                    <td
                      style={{
                        padding: '10px',
                        borderBottom: '1px solid #374151',
                        textAlign: 'center',
                        color: '#06b6d4',
                      }}
                    >
                      {percentage}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Players Table */}
      <div className="ns-panel" style={{ overflowX: 'auto', padding: 0, marginTop: '20px' }}>
        <table className="ns-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Player</th>
              <th style={{ textAlign: 'left' }}>Faction</th>
              <th style={{ textAlign: 'center' }}>VP</th>
              <th style={{ textAlign: 'center' }}>Public Obj</th>
              <th style={{ textAlign: 'center' }}>Secret Obj</th>
              <th style={{ textAlign: 'center' }}>Turns</th>
              <th style={{ textAlign: 'center' }}>Total Time</th>
              <th style={{ textAlign: 'center' }}>Avg Turn</th>
              <th style={{ textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orderedPlayers.map((player) => {
              const originalIndex = gameState.players.findIndex(p => p.id === player.id);
              const isCurrentPlayer = player.id === currentPlayer.id;
              return (
                <PlayerRow
                  key={player.id}
                  player={player}
                  isCurrentPlayer={isCurrentPlayer}
                  onOpenObjectives={() => setSelectedPlayerId(player.id)}
                  onSetCurrentPlayer={() => handleSetCurrentPlayer(originalIndex)}
                  onAdjustVP={(amount) => handleAdjustVP(player.id, amount)}
                />
              );
            })}
          </tbody>
        </table>
      </div>

          {/* Objectives Log */}
          <div style={{ marginTop: '30px' }}>
            <h2>Objectives Log</h2>
            {gameState.objectives.length === 0 ? (
              <p style={{ color: '#666' }}>No objectives scored yet</p>
            ) : (
              <div style={{ maxHeight: '300px', overflow: 'auto' }}>
                {[...gameState.objectives]
                  .reverse()
                  .map((obj) => {
                    const player = gameState.players.find(
                      (p) => p.id === obj.playerId
                    );
                    if (!player) return null;

                    return (
                      <div
                        key={obj.id}
                        style={{
                          padding: '10px',
                          marginBottom: '8px',
                          backgroundColor:
                            obj.type === 'public' ? '#E3F2FD' : '#FFF3E0',
                          borderRadius: '4px',
                          borderLeft: `4px solid ${
                            obj.type === 'public' ? '#2196F3' : '#FF9800'
                          }`,
                        }}
                      >
                        <strong>Round {obj.roundScored}</strong> – {player.name} (
                        {player.faction}) scored{' '}
                        <strong>
                          {obj.type === 'public' ? 'Public' : 'Secret'}: {obj.name}
                        </strong>{' '}
                        (+{obj.vpValue} VP)
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Battles Tab */}
      {activeTab === 'battles' && (
        <BattlesPanel
          battles={gameState.battles}
          players={gameState.players}
          currentRound={gameState.currentRound}
          currentPhase={gameState.currentPhase}
          onAddBattle={handleAddBattle}
          currentPlayerId={undefined}
          isHost={true}
          onSendAction={undefined}
          roomId={undefined}
        />
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && <ChartsPanel gameState={gameState} />}

      {/* Rounds Tab */}
      {activeTab === 'rounds' && <RoundSummaryPanel gameState={gameState} />}

      {/* Log Tab */}
      {activeTab === 'log' && (
        <div className="ns-panel">
          <div className="hud-label" style={{ marginBottom: '10px' }}>
            // Action Log
          </div>
          <h3
            style={{
              marginTop: 0,
              marginBottom: '14px',
              fontFamily: 'var(--ns-font-mono)',
              color: 'var(--ns-accent-cyan)',
              letterSpacing: '0.14em',
              fontSize: '1rem',
            }}
          >
            Session History
          </h3>
          {history.length === 0 ? (
            <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
              No actions yet.
            </div>
          ) : (
            <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
              {history
                .slice()
                .reverse()
                .map((item, idx) => (
                  <div
                    key={`${item.timestamp}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--ns-border-subtle)',
                    }}
                  >
                    <div style={{ color: 'var(--ns-text-main)' }}>{item.action}</div>
                    <div
                      style={{
                        color: 'var(--ns-text-muted)',
                        fontFamily: 'var(--ns-font-mono)',
                        fontSize: '0.8rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Data Export/Import Tab */}
      {activeTab === 'data' && (
        <DataExportPanel
          gameState={gameState}
          onImportGame={handleImportGame}
        />
      )}

      {/* History Tab (legacy archive + claims + compare) */}
      {activeTab === 'history' && auth && (
        <MyGamesTab
          auth={auth}
          onRequestSignIn={() => onOpenLogin?.()}
        />
      )}
      {activeTab === 'history' && !auth && (
        <div className="ns-panel" style={{ padding: 24, marginTop: 16 }}>
          <div className="hud-label" style={{ marginBottom: 8 }}>// Offline</div>
          <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
            The History tab requires Supabase to be configured.
          </div>
        </div>
      )}

      {/* Objectives Modal (works across all tabs) */}
      {selectedPlayer && (
        <ObjectivesModal
          player={selectedPlayer}
          currentRound={gameState.currentRound}
          onClose={() => setSelectedPlayerId(null)}
          onAddObjective={handleAddObjective}
          objectives={gameState.objectives}
          onOpenLibrary={() => {
            setObjectiveLibraryContext({
              playerId: selectedPlayer.id,
              mode: 'score',
            });
            setShowObjectiveLibrary(true);
          }}
        />
      )}

      {/* Objective Library Modal */}
      {showObjectiveLibrary && (
        <ObjectiveLibrary
          onClose={() => setShowObjectiveLibrary(false)}
          onSelectObjective={handleObjectiveSelected}
          selectedObjectives={gameState.objectives.map(o => o.name)}
        />
      )}

      {/* Keyboard Shortcuts Help (only on Tracker tab) */}
      {activeTab === 'tracker' && <KeyboardShortcutsHelp />}

      {/* Quick Reference Card */}
      <QuickReferenceCard isOpen={showQuickRef} onClose={() => setShowQuickRef(false)} />

      {/* Rulebook Viewer */}
      <RulebookViewer isOpen={showRulebook} onClose={() => setShowRulebook(false)} />

      {/* End Game Awards Modal */}
      <EndGameAwardsModal 
        isOpen={showEndGameModal} 
        gameState={gameState}
        onClose={() => setShowEndGameModal(false)} 
        onEndGame={async () => {
          try {
            const archivedId = await archiveCompletedGame(gameState, auth?.user?.id ?? null);
            if (archivedId) {
              toast.success('Game archived to your legacy log.');
            } else if (!auth?.configError) {
              toast.info('Game was not archived (offline or Supabase unavailable).');
            }
          } catch (err) {
            console.warn('[GameTracker] archive on end failed', err);
          }
          onNewGame();
        }}
      />
    </div>
  );
}
