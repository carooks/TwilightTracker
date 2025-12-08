/**
 * Twilight Imperium Game Tracker
 * 
 * A single-page app to track a Twilight Imperium game session.
 * 
 * Features:
 * - Player and faction management
 * - Turn order tracking with timers
 * - Victory points and objectives tracking
 * - Game metrics and statistics
 * - localStorage persistence
 * 
 * To run:
 * 1. npm install
 * 2. npm run dev
 * 3. Open http://localhost:5173 in your browser
 */

import { useState, useEffect } from 'react';
import { GameSetup } from './components/GameSetup';
import { GameTracker } from './components/GameTracker';
import { ToastContainer } from './components/ToastContainer';
import { ModeSelection } from './components/ModeSelection';
import { HostLobby } from './components/HostLobby';
import { PlayerJoin } from './components/PlayerJoin';
import { PlayerView } from './components/PlayerView';
import { useToast } from './hooks/useToast';
import { useSupabaseMultiplayer } from './hooks/useSupabaseMultiplayer';
import { GameState, GameSetupForm, Player } from './types';

const STORAGE_KEY = 'twilight-imperium-game-state';

type AppMode = 'selection' | 'solo' | 'host-lobby' | 'host-game' | 'player-join' | 'player-game';

function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [appMode, setAppMode] = useState<AppMode>('selection');
  const [roomCode, setRoomCode] = useState<string>('');
  const [playerId, setPlayerId] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const toast = useToast();
  const multiplayer = useSupabaseMultiplayer();

  // Load saved game on mount
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setShowResumePrompt(true);
        // Store temporarily for resume option
        (window as any).__savedGameState = parsed;
      } catch (error) {
        console.error('Failed to parse saved game:', error);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  // Save game state to localStorage whenever it changes
  useEffect(() => {
    if (gameState) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    }
  }, [gameState]);

  // Initialize new game from setup form
  const handleStartGame = (setupData: GameSetupForm) => {
    const players: Player[] = setupData.players.map((p, index) => ({
      id: `player_${index}_${Date.now()}`,
      name: p.name,
      faction: p.faction,
      color: p.color,
      victoryPoints: 0,
      publicObjectivesScored: 0,
      secretObjectivesScored: 0,
      totalTurns: 0,
      totalTimeMs: 0,
      timeByPhase: {
        Strategy: 0,
        Action: 0,
        Status: 0,
        Agenda: 0,
      },
    }));

    const newGameState: GameState = {
      players,
      currentPlayerIndex: 0,
      currentRound: 1,
      currentPhase: 'Strategy',
      gameStartTime: Date.now(),
      totalPausedTimeMs: 0,
      objectives: [],
      turns: [],
      battles: [],
      currentTurnStartTime: null,
      isGameActive: true,
      phaseStartTime: Date.now(),
      timeByPhase: {
        Strategy: 0,
        Action: 0,
        Status: 0,
        Agenda: 0,
      },
      vpHistory: [{
        roundNumber: 1,
        playerVPs: players.reduce((acc, p) => ({ ...acc, [p.id]: 0 }), {}),
      }],
    };

    setGameState(newGameState);
    setShowResumePrompt(false);
  };

  // Resume saved game
  const handleResumeGame = () => {
    const saved = (window as any).__savedGameState;
    if (saved) {
      setGameState(saved);
      setShowResumePrompt(false);
    }
  };

  // Start new game (clearing saved data)
  const handleNewGame = () => {
    localStorage.removeItem(STORAGE_KEY);
    setGameState(null);
    setShowResumePrompt(false);
    setAppMode('selection');
    delete (window as any).__savedGameState;
  };

  // Update game state (partial updates)
  const handleUpdateGameState = (updates: Partial<GameState>) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const newState = { ...prev, ...updates };
      
      // If hosting, sync to multiplayer
      if (appMode === 'host-game') {
        multiplayer.updateGameState(newState);
      }
      
      return newState;
    });
  };

  // Handle mode selection
  const handleSelectMode = async (mode: 'solo' | 'host' | 'join') => {
    if (mode === 'solo') {
      setAppMode('solo');
    } else if (mode === 'host') {
      try {
        // Create multiplayer room
        const result = await multiplayer.createRoom('Host');
        setRoomCode(result.roomCode);
        setPlayerId(result.playerId);
        setAppMode('host-lobby');
        toast.success(`Room created: ${result.roomCode}`);
      } catch (error) {
        toast.error('Failed to create room. Check your Supabase configuration.');
      }
    } else {
      setAppMode('player-join');
    }
  };

  // Handle player joining room
  const handlePlayerJoin = async (code: string, name: string) => {
    try {
      const pid = await multiplayer.joinRoom(code, name);
      setRoomCode(code);
      setPlayerId(pid);
      setPlayerName(name);
      setAppMode('player-game');
      toast.success(`Joined room ${code}!`);
    } catch (error) {
      toast.error('Failed to join room. Check the code and try again.');
    }
  };

  // Handle host starting game from lobby
  const handleHostStartGame = () => {
    if (!multiplayer.room) return;
    
    // Convert multiplayer players to game players
    const players: Player[] = multiplayer.room.players.map((p: any) => ({
      id: p.id,
      name: p.name,
      faction: p.faction || 'Unknown',
      color: p.color || '#64748b',
      victoryPoints: 0,
      publicObjectivesScored: 0,
      secretObjectivesScored: 0,
      totalTurns: 0,
      totalTimeMs: 0,
      timeByPhase: {
        Strategy: 0,
        Action: 0,
        Status: 0,
        Agenda: 0,
      },
    }));

    const newGameState: GameState = {
      players,
      currentPlayerIndex: 0,
      currentRound: 1,
      currentPhase: 'Strategy',
      gameStartTime: Date.now(),
      totalPausedTimeMs: 0,
      objectives: [],
      turns: [],
      battles: [],
      currentTurnStartTime: null,
      isGameActive: true,
      phaseStartTime: Date.now(),
      timeByPhase: {
        Strategy: 0,
        Action: 0,
        Status: 0,
        Agenda: 0,
      },
      vpHistory: [{
        roundNumber: 1,
        playerVPs: players.reduce((acc, p) => ({ ...acc, [p.id]: 0 }), {}),
      }],
    };

    setGameState(newGameState);
    multiplayer.updateGameState(newGameState);
    setAppMode('host-game');
    toast.success('Game started!');
  };

  // Listen for player actions
  useEffect(() => {
    if (appMode !== 'host-game') return;

    const handlePlayerAction = (event: any) => {
      const { playerId: actionPlayerId, action } = event.detail;
      
      if (action.type === 'END_TURN' && gameState) {
        // Find player and end their turn
        const playerIndex = gameState.players.findIndex(p => p.id === actionPlayerId);
        if (playerIndex !== -1 && playerIndex === gameState.currentPlayerIndex) {
          // End turn logic would go here
          toast.info(`${gameState.players[playerIndex].name} ended their turn`);
        }
      }
    };

    window.addEventListener('multiplayer-action', handlePlayerAction);
    return () => window.removeEventListener('multiplayer-action', handlePlayerAction);
  }, [appMode, gameState, toast]);

  // Show resume prompt if we have a saved game
  if (showResumePrompt) {
    return (
      <>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            backgroundColor: '#050814',
          }}
        >
          <div
            style={{
              backgroundColor: '#0b1020',
              border: '2px solid #374151',
              padding: '40px',
              borderRadius: '8px',
              boxShadow: '0 0 30px rgba(0, 0, 0, 0.8)',
              textAlign: 'center',
              maxWidth: '500px',
            }}
          >
            <h1 style={{ marginTop: 0, color: '#fbbf24', textShadow: '0 0 15px rgba(251, 191, 36, 0.3)' }}>
              Twilight Imperium Game Tracker
            </h1>
            <p style={{ fontSize: '18px', marginBottom: '30px', color: '#9ca3af' }}>
              A saved game was found. Would you like to resume or start a new game?
            </p>
            <button
              onClick={handleResumeGame}
              style={{
                padding: '15px 30px',
                fontSize: '18px',
                marginRight: '15px',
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
              Resume Game
            </button>
            <button
              onClick={handleNewGame}
              style={{
                padding: '15px 30px',
                fontSize: '18px',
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
              Start New Game
            </button>
          </div>
        </div>
        <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
      </>
    );
  }

  // Render based on app mode
  switch (appMode) {
    case 'selection':
      return (
        <>
          <ModeSelection onSelectMode={handleSelectMode} />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'host-lobby':
      return (
        <>
          <HostLobby
            roomCode={roomCode}
            players={multiplayer.room?.players || []}
            onStartGame={handleHostStartGame}
            onCancel={() => {
              multiplayer.disconnect();
              setAppMode('selection');
            }}
          />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'player-join':
      return (
        <>
          <PlayerJoin
            onJoin={handlePlayerJoin}
            onBack={() => setAppMode('selection')}
          />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'player-game':
      return (
        <>
          <PlayerView
            roomCode={roomCode}
            playerId={playerId}
            playerName={playerName}
            onLeave={() => {
              multiplayer.disconnect();
              setAppMode('selection');
            }}
          />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'host-game':
      // Host game view - show full GameTracker
      if (gameState) {
        return (
          <>
            <GameTracker
              gameState={gameState}
              onUpdateGameState={handleUpdateGameState}
              onNewGame={handleNewGame}
              toast={toast}
            />
            <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
          </>
        );
      }
      return null;

    case 'solo':
    default:
      // Solo mode - traditional flow
      // Show game tracker if game is active
      if (gameState) {
        return (
          <>
            <GameTracker
              gameState={gameState}
              onUpdateGameState={handleUpdateGameState}
              onNewGame={handleNewGame}
              toast={toast}
            />
            <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
          </>
        );
      }

      // Show setup form by default
      return (
        <>
          <GameSetup onStartGame={handleStartGame} />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );
  }
}

export default App;
