import { useState, useCallback } from 'react';
import { GameState, Objective, Battle, Turn } from '../types';
import { useGameTimer, formatTime } from '../hooks/useGameTimer';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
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
import { EndGameModal } from './EndGameModal';
import { ObjectiveLibrary, ObjectiveCard } from './ObjectiveLibrary';

interface GameTrackerProps {
  gameState: GameState;
  onUpdateGameState: (updates: Partial<GameState>) => void;
  onNewGame: () => void;
  toast: {
    success: (message: string, duration?: number) => string;
    error: (message: string, duration?: number) => string;
    info: (message: string, duration?: number) => string;
    warning: (message: string, duration?: number) => string;
  };
}

type TabView = 'tracker' | 'battles' | 'analytics' | 'rounds' | 'data';

interface HistoryState {
  state: GameState;
  action: string;
  timestamp: number;
}

export function GameTracker({
  gameState,
  onUpdateGameState,
  onNewGame,
  toast,
}: GameTrackerProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);
  const [activeTab, setActiveTab] = useState<TabView>('tracker');
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [showRulebook, setShowRulebook] = useState(false);
  const [showQuickRef, setShowQuickRef] = useState(false);
  const [showEndGameModal, setShowEndGameModal] = useState(false);
  const [showObjectiveLibrary, setShowObjectiveLibrary] = useState(false);
  const [objectiveLibraryContext, setObjectiveLibraryContext] = useState<{
    playerId: string | null;
    mode: 'score' | 'browse';
  }>({ playerId: null, mode: 'browse' });

  const { totalGameTimeMs, currentTurnTimeMs } = useGameTimer(
    gameState.gameStartTime,
    gameState.currentTurnStartTime,
    gameState.isGameActive
  );

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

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
    const phaseElapsed = now - gameState.phaseStartTime;
    
    // Update time tracking for the phase that just ended
    const updatedTimeByPhase = { ...gameState.timeByPhase };
    updatedTimeByPhase[gameState.currentPhase] += phaseElapsed;

    saveToHistory(`Phase change to ${newPhase}`);
    
    onUpdateGameState({
      currentPhase: newPhase,
      phaseStartTime: now,
      timeByPhase: updatedTimeByPhase,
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

    // Advance to next player
    const nextPlayerIndex =
      (gameState.currentPlayerIndex + 1) % gameState.players.length;
    const nextPlayer = gameState.players[nextPlayerIndex];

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
    } else {
      toast.success(`${currentPlayerData.name}'s turn ended. ${nextPlayer.name} is up!`);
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

    saveToHistory(`Next round (${gameState.currentRound + 1})`);

    onUpdateGameState({
      currentRound: gameState.currentRound + 1,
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
    }
  }, [objectiveLibraryContext, gameState.currentRound, toast]);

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
  const tabs: TabView[] = ['tracker', 'battles', 'analytics', 'rounds', 'data'];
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

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <div>
          <h1 style={{ 
            margin: 0, 
            marginBottom: '10px',
            color: '#fbbf24',
            fontSize: '1.75rem',
            textShadow: '0 0 15px rgba(251, 191, 36, 0.3)'
          }}>
            Twilight Imperium Game Tracker
          </h1>
          <div style={{ fontSize: '18px', marginBottom: '10px', color: '#e5e7eb' }}>
            <strong>Round:</strong> {gameState.currentRound} |{' '}
            <strong>Total Time:</strong> {formatTime(totalGameTimeMs)}
          </div>
          <PhaseSelector
            currentPhase={gameState.currentPhase}
            onPhaseChange={handlePhaseChange}
          />
        </div>
        <div>
          <button
            onClick={handleNextRound}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#06b6d4',
              color: '#050814',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#0891b2';
              e.currentTarget.style.boxShadow = '0 0 15px rgba(6, 182, 212, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#06b6d4';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            Next Round
          </button>
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: history.length === 0 ? 'not-allowed' : 'pointer',
              backgroundColor: history.length === 0 ? '#374151' : '#fbbf24',
              color: history.length === 0 ? '#6b7280' : '#050814',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
              opacity: history.length === 0 ? 0.5 : 1,
            }}
            onMouseEnter={(e) => {
              if (history.length > 0) {
                e.currentTarget.style.backgroundColor = '#f59e0b';
              }
            }}
            onMouseLeave={(e) => {
              if (history.length > 0) {
                e.currentTarget.style.backgroundColor = '#fbbf24';
              }
            }}
          >
            ↶ Undo ({history.length})
          </button>
          <button
            onClick={() => setShowMetrics(!showMetrics)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#8b5cf6',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#7c3aed';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#8b5cf6';
            }}
          >
            {showMetrics ? 'Hide' : 'Show'} Metrics
          </button>
          <button
            onClick={() => setShowRulebook(true)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#06b6d4',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#0891b2';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#06b6d4';
            }}
          >
            📖 Rules (F2)
          </button>
          <button
            onClick={() => setShowQuickRef(true)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#8b5cf6',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#7c3aed';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#8b5cf6';
            }}
          >
            📚 Quick Ref (F1)
          </button>
          <button
            onClick={() => setShowEndGameModal(true)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#fbbf24',
              color: '#050814',
              border: '2px solid #f59e0b',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
              boxShadow: '0 0 15px rgba(251, 191, 36, 0.4)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f59e0b';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(251, 191, 36, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fbbf24';
              e.currentTarget.style.boxShadow = '0 0 15px rgba(251, 191, 36, 0.4)';
            }}
          >
            🏁 End Game
          </button>
          <button
            onClick={() => {
              setObjectiveLibraryContext({ playerId: null, mode: 'browse' });
              setShowObjectiveLibrary(true);
            }}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              marginRight: '10px',
              cursor: 'pointer',
              backgroundColor: '#8b5cf6',
              color: 'white',
              border: '2px solid #7c3aed',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
              boxShadow: '0 0 15px rgba(139, 92, 246, 0.4)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#7c3aed';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(139, 92, 246, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#8b5cf6';
              e.currentTarget.style.boxShadow = '0 0 15px rgba(139, 92, 246, 0.4)';
            }}
          >
            📜 Objectives
          </button>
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
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              cursor: 'pointer',
              backgroundColor: '#dc2626',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#b91c1c';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#dc2626';
            }}
          >
            New Game
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '20px',
          borderBottom: '2px solid #374151',
          paddingBottom: '10px',
        }}
      >
        {(['tracker', 'battles', 'analytics', 'rounds', 'data'] as TabView[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              fontWeight: activeTab === tab ? 'bold' : 'normal',
              backgroundColor: activeTab === tab ? '#2563eb' : 'transparent',
              color: activeTab === tab ? 'white' : '#9ca3af',
              border: 'none',
              borderRadius: '5px 5px 0 0',
              cursor: 'pointer',
              textTransform: 'capitalize',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              if (activeTab !== tab) {
                e.currentTarget.style.color = '#d1d5db';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== tab) {
                e.currentTarget.style.color = '#9ca3af';
              }
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tracker Tab */}
      {activeTab === 'tracker' && (
        <>
          {/* Quick Stats Dashboard */}
          <QuickStats gameState={gameState} />

          {/* Current Turn Controls */}
          <div
            style={{
              padding: '20px',
              backgroundColor: '#0b1020',
              borderRadius: '8px',
              marginBottom: '20px',
              border: `2px solid ${currentPlayer.color}`,
              boxShadow: `0 0 20px ${currentPlayer.color}60`,
            }}
          >
            <h2 style={{ 
              marginTop: 0,
              color: '#e5e7eb',
              fontSize: '1.5rem'
            }}>
              Current Player: <span style={{ color: currentPlayer.color }}>{currentPlayer.name}</span> ({currentPlayer.faction})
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
            <div>
              {!gameState.currentTurnStartTime ? (
                <button
                  onClick={handleStartTurn}
                  style={{
                    padding: '15px 30px',
                    fontSize: '18px',
                    cursor: 'pointer',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#059669';
                    e.currentTarget.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.5)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#10b981';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  Start Turn
                </button>
              ) : (
                <button
                  onClick={handleEndTurn}
                  style={{
                    padding: '15px 30px',
                    fontSize: '18px',
                    cursor: 'pointer',
                    backgroundColor: '#dc2626',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    fontWeight: '600',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#b91c1c';
                    e.currentTarget.style.boxShadow = '0 0 20px rgba(220, 38, 38, 0.5)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#dc2626';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  End Turn
                </button>
              )}
            </div>
          </div>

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
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#0b1020' }}>
          <thead>
            <tr style={{ backgroundColor: '#1f2937', color: 'white' }}>
              <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Player</th>
              <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #374151' }}>Faction</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>VP</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                Public Obj
              </th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                Secret Obj
              </th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>Turns</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #374151' }}>
                Total Time
              </th>
              <th style={{ padding: '12px', textAlign: 'center' }}>
                Avg Turn
              </th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {gameState.players.map((player, index) => (
              <PlayerRow
                key={player.id}
                player={player}
                isCurrentPlayer={index === gameState.currentPlayerIndex}
                onOpenObjectives={() => setSelectedPlayerId(player.id)}
                onSetCurrentPlayer={() => handleSetCurrentPlayer(index)}
                onAdjustVP={(amount) => handleAdjustVP(player.id, amount)}
              />
            ))}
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
        />
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && <ChartsPanel gameState={gameState} />}

      {/* Rounds Tab */}
      {activeTab === 'rounds' && <RoundSummaryPanel gameState={gameState} />}

      {/* Data Export/Import Tab */}
      {activeTab === 'data' && (
        <DataExportPanel
          gameState={gameState}
          onImportGame={handleImportGame}
        />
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

      {/* End Game Modal */}
      <EndGameModal 
        isOpen={showEndGameModal} 
        gameState={gameState}
        onClose={() => setShowEndGameModal(false)} 
        onEndGame={onNewGame}
      />
    </div>
  );
}
