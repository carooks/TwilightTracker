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

import { useState, useEffect, useRef } from 'react';
import { GameSetup } from './components/GameSetup';
import { GameTracker } from './components/GameTracker';
import { ToastContainer } from './components/ToastContainer';
import { AudioControls } from './components/AudioControls';
import { ModeSelection } from './components/ModeSelection';
import { HostLobby } from './components/HostLobby';
import { PlayerJoin } from './components/PlayerJoin';
import { PlayerView } from './components/PlayerView';
import { MetricsDashboard } from './components/MetricsDashboard';
import { LoginModal } from './components/LoginModal';
import { useToast } from './hooks/useToast';
import { useSupabaseMultiplayer } from './hooks/useSupabaseMultiplayer';
import { useSupabaseAuth } from './hooks/useSupabaseAuth';
import { getSupabaseBrowserClient, supabaseBrowserConfigError } from './lib/supabaseBrowser';
import { GameState, GameSetupForm, Player } from './types';

const STORAGE_KEY = 'twilight-imperium-game-state';

type AppMode = 'selection' | 'solo' | 'host-lobby' | 'host-game' | 'player-join' | 'player-game' | 'metrics';

type MultiplayerSession = {
  roomCode: string;
  playerId: string;
  playerName: string;
  isHost: boolean;
  timestamp: number;
};

function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [pendingMultiplayerSession, setPendingMultiplayerSession] = useState<MultiplayerSession | null>(null);
  const [isResumingMultiplayer, setIsResumingMultiplayer] = useState(false);
  const [showManualHostRejoin, setShowManualHostRejoin] = useState(false);
  const [manualHostRoomCode, setManualHostRoomCode] = useState('');
  const [isManualHostRejoining, setIsManualHostRejoining] = useState(false);
  const [appMode, setAppMode] = useState<AppMode>('selection');
  const [roomCode, setRoomCode] = useState<string>('');
  const [playerId, setPlayerId] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const toast = useToast();
  const multiplayer = useSupabaseMultiplayer();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const auth = useSupabaseAuth();
  const signedInLabel = auth.user
    ? auth.profile?.display_name ?? auth.user.email ?? null
    : null;

  const autoStartGameInLobbyRef = useRef(false);

  // Detect /join/:roomCode URL on mount
  useEffect(() => {
    const path = window.location.pathname;
    console.log('Current URL path:', path);
    const joinMatch = path.match(/^\/join\/([A-Za-z0-9]{6})$/i);
    
    if (joinMatch) {
      const codeFromUrl = joinMatch[1].toUpperCase();
      console.log('✓ Detected join URL with code:', codeFromUrl);
      setRoomCode(codeFromUrl);
      setAppMode('player-join');
      // Clean up URL without reloading
      window.history.replaceState({}, '', '/');
      toast.info(`Joining room ${codeFromUrl}...`);
      return; // Skip session restoration if coming from join link
    }
    
    // Load saved multiplayer session on mount (for reconnecting)
    const savedSession = localStorage.getItem('multiplayer-session');
    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);
        const now = Date.now();
        // Session expires after 4 hours
        if (session.timestamp && now - session.timestamp < 4 * 60 * 60 * 1000) {
          console.log('Found saved multiplayer session:', session);
          setPendingMultiplayerSession(session as MultiplayerSession);
        } else {
          // Session expired
          localStorage.removeItem('multiplayer-session');
        }
      } catch (error) {
        console.error('Failed to restore session:', error);
        localStorage.removeItem('multiplayer-session');
      }
    }
  }, []);

  const handleForgetMultiplayerSession = () => {
    localStorage.removeItem('multiplayer-session');
    setPendingMultiplayerSession(null);
    toast.info('Cleared saved multiplayer session');
  };

  const handleResumeMultiplayerSession = async () => {
    if (!pendingMultiplayerSession) return;

    setIsResumingMultiplayer(true);
    setGameState(null);

    try {
      if (supabaseBrowserConfigError) {
        throw new Error(supabaseBrowserConfigError);
      }

      const supabase = getSupabaseBrowserClient();
      const normalizedCode = pendingMultiplayerSession.roomCode.toUpperCase();

      const { data: roomData, error: roomError } = await supabase
        .from('rooms')
        .select('status')
        .eq('code', normalizedCode)
        .single();

      if (roomError || !roomData) {
        throw new Error('Room not found');
      }

      const pid = await multiplayer.joinRoom(
        normalizedCode,
        pendingMultiplayerSession.playerName,
        pendingMultiplayerSession.playerId
      );

      setRoomCode(normalizedCode);
      setPlayerId(pid);
      setPlayerName(pendingMultiplayerSession.playerName);
      setPendingMultiplayerSession(null);

      localStorage.setItem('multiplayer-session', JSON.stringify({
        ...pendingMultiplayerSession,
        roomCode: normalizedCode,
        playerId: pid,
        timestamp: Date.now(),
      }));

      if (pendingMultiplayerSession.isHost) {
        setAppMode(roomData.status === 'in-progress' ? 'host-game' : 'host-lobby');
        toast.success('Reconnected as host');
      } else {
        setAppMode('player-game');
        toast.success(`Reconnected as ${pendingMultiplayerSession.playerName}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not reconnect.';
      toast.error(message);
    } finally {
      setIsResumingMultiplayer(false);
    }
  };

  const handleManualHostRejoin = async () => {
    const normalizedCode = String(manualHostRoomCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {
      toast.error('Enter a valid 6-character room code');
      return;
    }

    setIsManualHostRejoining(true);
    setGameState(null);

    try {
      if (supabaseBrowserConfigError) {
        throw new Error(supabaseBrowserConfigError);
      }

      const supabase = getSupabaseBrowserClient();

      const { data: roomRow, error: roomError } = await supabase
        .from('rooms')
        .select('id,code,status')
        .eq('code', normalizedCode)
        .single();

      if (roomError || !roomRow?.id) {
        throw new Error('Room not found');
      }

      // Only allow "manual host rejoin" if a host record already exists in the room.
      const { data: hostRows, error: hostError } = await supabase
        .from('players')
        .select('id,name,is_host,joined_at')
        .eq('room_id', roomRow.id)
        .eq('is_host', true)
        .order('joined_at', { ascending: true });

      if (hostError) {
        throw hostError;
      }

      const hostPlayer = Array.isArray(hostRows) ? hostRows[0] : null;
      if (!hostPlayer?.id || !hostPlayer?.name) {
        throw new Error('No host record found for this room');
      }

      const pid = await multiplayer.joinRoom(normalizedCode, hostPlayer.name, hostPlayer.id);

      setRoomCode(normalizedCode);
      setPlayerId(pid);
      setPlayerName(hostPlayer.name);

      localStorage.setItem('multiplayer-session', JSON.stringify({
        roomCode: normalizedCode,
        playerId: pid,
        playerName: hostPlayer.name,
        isHost: true,
        timestamp: Date.now(),
      }));

      setShowManualHostRejoin(false);
      setManualHostRoomCode('');

      setAppMode(roomRow.status === 'in-progress' ? 'host-game' : 'host-lobby');
      toast.success('Rejoined as host');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not rejoin as host.';
      toast.error(message);
    } finally {
      setIsManualHostRejoining(false);
    }
  };

  const handleCreateNewHostRoom = async () => {
    try {
      const result = await multiplayer.createRoom('Host');
      setRoomCode(result.roomCode);
      setPlayerId(result.playerId);
      setPlayerName('Host');
      setAppMode('host-lobby');

      localStorage.setItem('multiplayer-session', JSON.stringify({
        roomCode: result.roomCode,
        playerId: result.playerId,
        playerName: 'Host',
        isHost: true,
        timestamp: Date.now(),
      }));

      setShowManualHostRejoin(false);
      setManualHostRoomCode('');
      toast.success(`Room created: ${result.roomCode}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create room.';
      toast.error(message || 'Failed to create room. Check your Supabase configuration.');
    }
  };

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

  // Monitor room status - auto-transition players when game starts
  useEffect(() => {
    if (appMode === 'player-game' && multiplayer.room?.status === 'in-progress' && !gameState) {
      // Game has started but player doesn't have game state yet
      // Listen for initial game state from Supabase
      console.log('Game started, waiting for game state...');
    }
  }, [appMode, multiplayer.room?.status, gameState]);

  // Auto-reconnect multiplayer sessions after sleep/network drops.
  // This is especially important for the host: a dropped realtime channel should not strand the table.
  const autoReconnectRef = useRef({ attempts: 0, lastAttemptAt: 0 });
  useEffect(() => {
    if (appMode === 'selection' || appMode === 'solo' || appMode === 'player-join') return;
    if (!roomCode || !playerName) return;

    if (multiplayer.connectionStatus === 'connected') {
      autoReconnectRef.current = { attempts: 0, lastAttemptAt: 0 };
      return;
    }

    if (multiplayer.connectionStatus === 'connecting') return;
    if (multiplayer.connectionStatus !== 'disconnected' && multiplayer.connectionStatus !== 'error') return;

    const now = Date.now();
    if (now - autoReconnectRef.current.lastAttemptAt < 5_000) return;
    if (autoReconnectRef.current.attempts >= 5) return;

    autoReconnectRef.current.attempts += 1;
    autoReconnectRef.current.lastAttemptAt = now;

    let storedPlayerId: string | null = null;
    try {
      const raw = localStorage.getItem('multiplayer-session');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MultiplayerSession>;
        const storedCode = typeof parsed.roomCode === 'string' ? parsed.roomCode.toUpperCase() : '';
        const storedName = typeof parsed.playerName === 'string' ? parsed.playerName : '';
        if (storedCode === roomCode.toUpperCase() && storedName === playerName) {
          storedPlayerId = typeof parsed.playerId === 'string' ? parsed.playerId : null;
        }
      }
    } catch {
      storedPlayerId = null;
    }

    const playerIdHint = playerId || storedPlayerId;

    multiplayer
      .joinRoom(roomCode.toUpperCase(), playerName, playerIdHint)
      .then((pid) => {
        if (pid && pid !== playerId) setPlayerId(pid);
      })
      .catch((error) => {
        console.warn('Auto-reconnect failed:', error);
      });
  }, [appMode, roomCode, playerName, playerId, multiplayer.connectionStatus, multiplayer]);

  const normalizeGameState = (raw: any): GameState | null => {
    if (!raw || typeof raw !== 'object') return null;

    const allowedPhases = new Set(['Strategy', 'Action', 'Status', 'Agenda']);
    const rawPhase = typeof raw.currentPhase === 'string' ? raw.currentPhase : 'Strategy';
    const currentPhase = allowedPhases.has(rawPhase)
      ? (rawPhase as any)
      : (rawPhase === 'Lobby' ? 'Strategy' : 'Strategy');

    const playersRaw = Array.isArray(raw.players) ? raw.players : [];
    const players: Player[] = playersRaw
      .filter((p: any) => p && typeof p === 'object')
      .map((p: any, index: number) => {
        const id = typeof p.id === 'string' && p.id ? p.id : `player_${index}_${Date.now()}`;
        const name = typeof p.name === 'string' ? p.name : `Player ${index + 1}`;
        const faction = typeof p.faction === 'string' ? p.faction : '';
        const color = typeof p.color === 'string' ? p.color : '#64748b';
        const victoryPoints = typeof p.victoryPoints === 'number' ? p.victoryPoints : 0;

        const timeByPhase = (p.timeByPhase && typeof p.timeByPhase === 'object')
          ? {
              Strategy: Number(p.timeByPhase.Strategy || 0),
              Action: Number(p.timeByPhase.Action || 0),
              Status: Number(p.timeByPhase.Status || 0),
              Agenda: Number(p.timeByPhase.Agenda || 0),
            }
          : { Strategy: 0, Action: 0, Status: 0, Agenda: 0 };

        const planetsRaw = Array.isArray((p as any).planets) ? (p as any).planets : [];
        const planets = planetsRaw
          .filter((pl: any) => pl && typeof pl === 'object')
          .map((pl: any, planetIndex: number) => {
            const planetId = typeof pl.id === 'string' && pl.id
              ? pl.id
              : `planet_${id}_${planetIndex}_${Date.now()}`;
            const planetName = typeof pl.name === 'string' ? pl.name : '';
            return {
              id: planetId,
              name: planetName,
              resources: typeof pl.resources === 'number' ? pl.resources : Number(pl.resources || 0),
              influence: typeof pl.influence === 'number' ? pl.influence : Number(pl.influence || 0),
              exhausted: Boolean(pl.exhausted),
            };
          })
          .filter((pl: any) => pl.name);

        return {
          id,
          name,
          faction,
          color,
          victoryPoints,
          publicObjectivesScored: typeof p.publicObjectivesScored === 'number' ? p.publicObjectivesScored : 0,
          secretObjectivesScored: typeof p.secretObjectivesScored === 'number' ? p.secretObjectivesScored : 0,
          totalTurns: typeof p.totalTurns === 'number' ? p.totalTurns : 0,
          totalTimeMs: typeof p.totalTimeMs === 'number' ? p.totalTimeMs : 0,
          timeByPhase,
          hasPassed: Boolean(p.hasPassed),
          strategyCard: typeof p.strategyCard === 'string' ? p.strategyCard : undefined,
          planets,
        };
      });

    const currentPlayerIndex = (typeof raw.currentPlayerIndex === 'number' && Number.isFinite(raw.currentPlayerIndex))
      ? raw.currentPlayerIndex
      : 0;
    const safeCurrentPlayerIndex = players.length > 0
      ? Math.max(0, Math.min(currentPlayerIndex, players.length - 1))
      : 0;

    const defaultTurnOrder = players.map((p) => p.id);
    const turnOrder = Array.isArray(raw.turnOrder) && raw.turnOrder.length > 0
      ? raw.turnOrder.filter((id: any) => typeof id === 'string')
      : defaultTurnOrder;

    const derivedActivePlayerId = (currentPhase === 'Action' && Array.isArray(turnOrder) && turnOrder.length > 0)
      ? (turnOrder[safeCurrentPlayerIndex] || null)
      : (players[safeCurrentPlayerIndex]?.id || null);

    const timeByPhase = (raw.timeByPhase && typeof raw.timeByPhase === 'object')
      ? {
          Strategy: Number(raw.timeByPhase.Strategy || 0),
          Action: Number(raw.timeByPhase.Action || 0),
          Status: Number(raw.timeByPhase.Status || 0),
          Agenda: Number(raw.timeByPhase.Agenda || 0),
        }
      : { Strategy: 0, Action: 0, Status: 0, Agenda: 0 };

    const currentRound = typeof raw.currentRound === 'number' ? raw.currentRound : 1;

    const objectiveRelayRaw = raw.objectiveRelay && typeof raw.objectiveRelay === 'object'
      ? raw.objectiveRelay
      : null;

    const agendaVoteTrackerRaw = raw.agendaVoteTracker && typeof raw.agendaVoteTracker === 'object'
      ? raw.agendaVoteTracker
      : null;

    const normalized: GameState = {
      players,
      currentPlayerIndex: safeCurrentPlayerIndex,
      currentRound,
      currentPhase,
      speakerPlayerId: (typeof raw.speakerPlayerId === 'string' && raw.speakerPlayerId) ? raw.speakerPlayerId : null,
      activePlayerId: typeof raw.activePlayerId === 'string' ? raw.activePlayerId : derivedActivePlayerId,
      gameStartTime: typeof raw.gameStartTime === 'number' ? raw.gameStartTime : Date.now(),
      totalPausedTimeMs: typeof raw.totalPausedTimeMs === 'number' ? raw.totalPausedTimeMs : 0,
      pauseStartTime: typeof raw.pauseStartTime === 'number' ? raw.pauseStartTime : null,
      objectives: Array.isArray(raw.objectives) ? raw.objectives : [],
      turns: Array.isArray(raw.turns) ? raw.turns : [],
      battles: Array.isArray(raw.battles) ? raw.battles : [],
      agendas: Array.isArray(raw.agendas) ? raw.agendas : [],
      currentTurnStartTime: typeof raw.currentTurnStartTime === 'number' ? raw.currentTurnStartTime : null,
      isGameActive: typeof raw.isGameActive === 'boolean' ? raw.isGameActive : true,
      phaseStartTime: typeof raw.phaseStartTime === 'number' ? raw.phaseStartTime : Date.now(),
      timeByPhase,
      vpHistory: Array.isArray(raw.vpHistory) ? raw.vpHistory : [{
        roundNumber: currentRound,
        playerVPs: players.reduce((acc, p) => ({ ...acc, [p.id]: p.victoryPoints || 0 }), {} as Record<string, number>),
      }],
      turnOrder,
      mecaxTaken: typeof raw.mecaxTaken === 'boolean' ? raw.mecaxTaken : false,
      custodiansClaimed: typeof raw.custodiansClaimed === 'boolean' ? raw.custodiansClaimed : false,
      agendaUnlocked: typeof raw.agendaUnlocked === 'boolean' ? raw.agendaUnlocked : false,
      phaseChecklist: (raw.phaseChecklist && typeof raw.phaseChecklist === 'object') ? raw.phaseChecklist : undefined,
      objectiveRelay: objectiveRelayRaw
        ? {
            revealedObjectives: (() => {
              // Back-compat: older clients stored revealedObjectiveNames: string[]
              const legacyNames = Array.isArray((objectiveRelayRaw as any).revealedObjectiveNames)
                ? (objectiveRelayRaw as any).revealedObjectiveNames.filter((n: any) => typeof n === 'string')
                : [];

              const objects = Array.isArray((objectiveRelayRaw as any).revealedObjectives)
                ? (objectiveRelayRaw as any).revealedObjectives
                    .filter((o: any) => o && typeof o === 'object')
                    .map((o: any) => ({
                      objectiveName: typeof o.objectiveName === 'string' ? o.objectiveName : '',
                      vpValue: typeof o.vpValue === 'number' ? o.vpValue : 1,
                      type: o.type === 'secret' ? 'secret' : 'public',
                    }))
                    .filter((o: any) => o.objectiveName)
                : [];

              if (objects.length > 0) return objects;
              return legacyNames.map((name: string) => ({ objectiveName: name, vpValue: 1, type: 'public' as const }));
            })(),
            scoreRequests: Array.isArray((objectiveRelayRaw as any).scoreRequests)
              ? (objectiveRelayRaw as any).scoreRequests
                  .filter((r: any) => r && typeof r === 'object')
                  .map((r: any) => ({
                    id: typeof r.id === 'string' ? r.id : `req_${Date.now()}_${Math.random()}`,
                    playerId: typeof r.playerId === 'string' ? r.playerId : '',
                    objectiveName: typeof r.objectiveName === 'string' ? r.objectiveName : '',
                    vpValue: typeof r.vpValue === 'number' ? r.vpValue : 1,
                    type: r.type === 'secret' ? 'secret' : 'public',
                    status: r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending',
                    requestedAt: typeof r.requestedAt === 'number' ? r.requestedAt : Date.now(),
                    decidedAt: typeof r.decidedAt === 'number' ? r.decidedAt : undefined,
                  }))
                  .filter((r: any) => r.playerId && r.objectiveName)
              : [],
          }
        : undefined,
      agendaVoteTracker: agendaVoteTrackerRaw
        ? Object.fromEntries(
            Object.entries(agendaVoteTrackerRaw as Record<string, any>)
              .filter(([playerId]) => typeof playerId === 'string' && playerId)
              .map(([playerId, v]) => {
                const votesAgenda1Raw = (v as any)?.votesAgenda1;
                const votesAgenda2Raw = (v as any)?.votesAgenda2;

                // Back-compat: older shape used { totalVotes, votesCast }.
                const legacyVotesCastRaw = (v as any)?.votesCast;

                const votesAgenda1 = typeof votesAgenda1Raw === 'number'
                  ? votesAgenda1Raw
                  : (typeof legacyVotesCastRaw === 'number' ? legacyVotesCastRaw : Number(votesAgenda1Raw || legacyVotesCastRaw || 0));

                const votesAgenda2 = typeof votesAgenda2Raw === 'number'
                  ? votesAgenda2Raw
                  : Number(votesAgenda2Raw || 0);

                return [playerId, {
                  votesAgenda1: Number.isFinite(votesAgenda1) ? Math.max(0, votesAgenda1) : 0,
                  votesAgenda2: Number.isFinite(votesAgenda2) ? Math.max(0, votesAgenda2) : 0,
                }];
              })
          )
        : undefined,
    };

    return normalized;
  };

  // Listen for game state updates (for host reconnection and player sync)
  useEffect(() => {
    const handleGameStateUpdate = (event: any) => {
      console.log('Game state update received in App:', event.detail);
      const normalized = normalizeGameState(event.detail);
      if (normalized) setGameState(normalized);
    };

    window.addEventListener('gameStateUpdate', handleGameStateUpdate);
    return () => window.removeEventListener('gameStateUpdate', handleGameStateUpdate);
  }, []);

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
      hasPassed: false,
      strategyCard: undefined,
      planets: [],
    }));

    const newGameState: GameState = {
      players,
      currentPlayerIndex: 0,
      currentRound: 1,
      currentPhase: 'Strategy',
      speakerPlayerId: null,
      activePlayerId: players[0]?.id ?? null,
      gameStartTime: Date.now(),
      totalPausedTimeMs: 0,
      pauseStartTime: null,
      objectives: [],
      turns: [],
      battles: [],
      agendas: [],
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
      turnOrder: players.map(p => p.id),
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
    // If we have an active game, store a lightweight draft summary for Metrics auto-fill.
    try {
      if (gameState && gameState.players && Array.isArray(gameState.players)) {
        const now = Date.now();
        const startedAt = typeof gameState.gameStartTime === 'number' ? gameState.gameStartTime : null;
        const totalPaused = typeof gameState.totalPausedTimeMs === 'number' ? gameState.totalPausedTimeMs : 0;
        const pauseStart = typeof gameState.pauseStartTime === 'number' ? gameState.pauseStartTime : null;
        const currentlyPausedMs = pauseStart ? Math.max(0, now - pauseStart) : 0;
        const effectiveMs = startedAt ? Math.max(0, now - startedAt - totalPaused - currentlyPausedMs) : 0;

        const playedAt = new Date().toISOString().slice(0, 10);
        const durationMinutes = startedAt ? Math.max(0, Math.round(effectiveMs / 60000)) : null;
        const results = gameState.players
          .filter((p) => p && typeof p === 'object')
          .map((p) => ({
            playerName: typeof (p as any).name === 'string' ? (p as any).name : '',
            faction: typeof (p as any).faction === 'string' ? (p as any).faction : '',
            points: typeof (p as any).victoryPoints === 'number' ? (p as any).victoryPoints : 0,
          }))
          .filter((r) => r.playerName);

        if (results.length) {
          localStorage.setItem('tt-last-completed-game-draft', JSON.stringify({
            playedAt,
            durationMinutes,
            roomCode: roomCode || null,
            notes: '',
            results,
          }));
        }
      }
    } catch {
      // Best-effort only
    }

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
  const handleSelectMode = async (mode: 'solo' | 'host' | 'join' | 'metrics') => {
    if (mode === 'solo') {
      setAppMode('solo');
    } else if (mode === 'host') {
      // Show a host entry menu so users can either create a new room or rejoin an existing one.
      // This avoids the common "I clicked Host and lost my game" failure mode.
      setManualHostRoomCode('');
      setShowManualHostRejoin(true);
    } else {
      if (mode === 'metrics') {
        setAppMode('metrics');
      } else {
        setAppMode('player-join');
      }
    }
  };

  // Handle player joining room
  const handlePlayerJoin = async (code: string, name: string) => {
    try {
      const pid = await multiplayer.joinRoom(code, name);
      // Ensure player view doesn't render stale local game state from previous sessions.
      setGameState(null);
      setRoomCode(code);
      setPlayerId(pid);
      setPlayerName(name);
      setAppMode('player-game');
      
      // Save session for reconnection
      localStorage.setItem('multiplayer-session', JSON.stringify({
        roomCode: code,
        playerId: pid,
        playerName: name,
        isHost: false,
        timestamp: Date.now(),
      }));
      
      toast.success(`Joined room ${code}!`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to join room.';
      toast.error(message || 'Failed to join room. Check the code and try again.');
    }
  };

  // Handle host starting game from lobby
  const handleHostStartGame = async () => {
    if (!multiplayer.room) return;
    
    // Filter out host operator entries before starting game
    const actualPlayers = multiplayer.room.players.filter((p: any) => !p.isHost);
    
    // Convert multiplayer players to game players
    const players: Player[] = actualPlayers.map((p: any) => ({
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
      hasPassed: false,
      strategyCard: undefined,
      planets: [],
    }));

    const newGameState: GameState = {
      players,
      currentPlayerIndex: 0,
      currentRound: 1,
      currentPhase: 'Strategy',
      speakerPlayerId: null,
      activePlayerId: players[0]?.id ?? null,
      gameStartTime: Date.now(),
      totalPausedTimeMs: 0,
      pauseStartTime: null,
      objectives: [],
      turns: [],
      battles: [],
      agendas: [],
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
      turnOrder: players.map(p => p.id),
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

    setGameState(newGameState);
    
    // Update room status to 'in-progress' and save game state
    await multiplayer.startGame();
    console.log('Room status updated to in-progress');
    await multiplayer.updateGameState(newGameState);
    console.log('Game state saved to Supabase');
    
    setAppMode('host-game');
    
    // Update session to reflect game in progress
    localStorage.setItem('multiplayer-session', JSON.stringify({
      roomCode,
      playerId,
      playerName: 'Host',
      isHost: true,
      appMode: 'host-game',
      timestamp: Date.now(),
    }));
    toast.success('Game started!');
  };

  // Host lobby automation: if all players get readied via API/controllers, start the game automatically.
  useEffect(() => {
    if (appMode !== 'host-lobby') {
      autoStartGameInLobbyRef.current = false;
      return;
    }

    if (autoStartGameInLobbyRef.current) return;
    if (!multiplayer.room) return;
    if (multiplayer.room.status !== 'lobby') return;

    const actualPlayers = (multiplayer.room.players || []).filter((p: any) => !p.isHost);
    if (actualPlayers.length < 2) return;

    const allReady = actualPlayers.length > 0 && actualPlayers.every((p: any) => Boolean(p.isReady));
    if (!allReady) return;

    autoStartGameInLobbyRef.current = true;
    handleHostStartGame().catch((error) => {
      autoStartGameInLobbyRef.current = false;
      const message = error instanceof Error ? error.message : 'Failed to auto-start game.';
      toast.error(message);
    });
  }, [appMode, multiplayer.room, toast]);

  // Listen for player actions
  useEffect(() => {
    if (appMode !== 'host-game') return;

    const handlePlayerAction = (event: any) => {
      const detail = event?.detail;

      // Supabase broadcast format: { playerId, action: string, data: any }
      const actionPlayerId: string | null = detail && typeof detail.playerId === 'string' ? detail.playerId : null;
      const actionType: string | null = detail && typeof detail.action === 'string' ? detail.action : null;
      const actionData: any = detail && 'data' in detail ? detail.data : undefined;

      if (actionType === 'OBJECTIVE_SCORE_REQUEST' && actionPlayerId) {
        const objectiveName = typeof actionData?.objectiveName === 'string' ? actionData.objectiveName : '';
        const vpValue = typeof actionData?.vpValue === 'number' ? actionData.vpValue : 1;
        const type: 'public' | 'secret' = actionData?.type === 'secret' ? 'secret' : 'public';
        if (!objectiveName) return;

        setGameState((prev) => {
          if (!prev) return prev;
          const relay = prev.objectiveRelay ?? { revealedObjectives: [], scoreRequests: [] };

          const alreadyPending = relay.scoreRequests.some(
            (r) => r.status === 'pending' && r.playerId === actionPlayerId && r.objectiveName === objectiveName
          );
          if (alreadyPending) return prev;

          const request = {
            id: `req_${Date.now()}_${Math.random()}`,
            playerId: actionPlayerId,
            objectiveName,
            vpValue,
            type,
            status: 'pending' as const,
            requestedAt: Date.now(),
          };

          const newState: GameState = {
            ...prev,
            objectiveRelay: {
              ...relay,
              scoreRequests: [...relay.scoreRequests, request],
            },
          };

          multiplayer.updateGameState(newState);
          return newState;
        });

        toast.info(`Objective request: ${objectiveName}`);
        return;
      }

      // Planet tracker actions (PlayerView -> host)
      if (actionPlayerId && actionType) {
        const requireString = (value: any): string => (typeof value === 'string' ? value.trim() : '');
        const toFiniteNumber = (value: any): number => {
          const n = typeof value === 'number' ? value : Number(value);
          return Number.isFinite(n) ? n : 0;
        };

        if (actionType === 'PLANET_ADD') {
          const name = requireString(actionData?.name);
          if (!name) return;
          const resources = toFiniteNumber(actionData?.resources);
          const influence = toFiniteNumber(actionData?.influence);

          setGameState((prev) => {
            if (!prev) return prev;
            const nextPlayers = prev.players.map((p) => {
              if (p.id !== actionPlayerId) return p;
              const planets = Array.isArray(p.planets) ? p.planets : [];
              const newPlanet = {
                id: `planet_${Date.now()}_${Math.random()}`,
                name,
                resources,
                influence,
                exhausted: false,
              };
              return { ...p, planets: [...planets, newPlanet] };
            });

            const newState: GameState = { ...prev, players: nextPlayers };
            multiplayer.updateGameState(newState);
            return newState;
          });
          return;
        }

        if (actionType === 'PLANET_REMOVE') {
          const planetId = requireString(actionData?.planetId);
          if (!planetId) return;

          setGameState((prev) => {
            if (!prev) return prev;
            const nextPlayers = prev.players.map((p) => {
              if (p.id !== actionPlayerId) return p;
              const planets = Array.isArray(p.planets) ? p.planets : [];
              return { ...p, planets: planets.filter((pl) => pl.id !== planetId) };
            });

            const newState: GameState = { ...prev, players: nextPlayers };
            multiplayer.updateGameState(newState);
            return newState;
          });
          return;
        }

        if (actionType === 'PLANET_SET_EXHAUSTED') {
          const planetId = requireString(actionData?.planetId);
          if (!planetId) return;
          const exhausted = Boolean(actionData?.exhausted);

          setGameState((prev) => {
            if (!prev) return prev;
            const nextPlayers = prev.players.map((p) => {
              if (p.id !== actionPlayerId) return p;
              const planets = Array.isArray(p.planets) ? p.planets : [];
              return {
                ...p,
                planets: planets.map((pl) => (pl.id === planetId ? { ...pl, exhausted } : pl)),
              };
            });

            const newState: GameState = { ...prev, players: nextPlayers };
            multiplayer.updateGameState(newState);
            return newState;
          });
          return;
        }

        if (actionType === 'PLANET_TRANSFER') {
          const planetId = requireString(actionData?.planetId);
          const toPlayerId = requireString(actionData?.toPlayerId);
          if (!planetId || !toPlayerId) return;
          if (toPlayerId === actionPlayerId) return;

          setGameState((prev) => {
            if (!prev) return prev;

            const fromPlayer = prev.players.find((p) => p.id === actionPlayerId);
            const fromPlanets = Array.isArray(fromPlayer?.planets) ? fromPlayer!.planets! : [];
            const planet = fromPlanets.find((pl) => pl.id === planetId);
            if (!planet) return prev;

            const nextPlayers = prev.players.map((p) => {
              const planets = Array.isArray(p.planets) ? p.planets : [];
              if (p.id === actionPlayerId) {
                return { ...p, planets: planets.filter((pl) => pl.id !== planetId) };
              }
              if (p.id === toPlayerId) {
                return { ...p, planets: [...planets, planet] };
              }
              return p;
            });

            const newState: GameState = { ...prev, players: nextPlayers };
            multiplayer.updateGameState(newState);
            return newState;
          });
          return;
        }
      }

      // Legacy websocket multiplayer (if ever used): message.detail contains { type: 'PLAYER_ACTION', playerId, payload }
      if (detail && detail.type === 'PLAYER_ACTION' && gameState) {
        const legacyPlayerId = typeof detail.playerId === 'string' ? detail.playerId : null;
        const legacyPayload = detail.payload;
        if (legacyPayload?.type === 'END_TURN' && legacyPlayerId) {
          const playerIndex = gameState.players.findIndex(p => p.id === legacyPlayerId);
          if (playerIndex !== -1 && playerIndex === gameState.currentPlayerIndex) {
            toast.info(`${gameState.players[playerIndex].name} ended their turn`);
          }
        }
      }
    };

    window.addEventListener('playerAction', handlePlayerAction);
    window.addEventListener('multiplayer-action', handlePlayerAction);
    return () => {
      window.removeEventListener('playerAction', handlePlayerAction);
      window.removeEventListener('multiplayer-action', handlePlayerAction);
    };
  }, [appMode, gameState, multiplayer, toast]);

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
          <AudioControls />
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
          <ModeSelection
            onSelectMode={handleSelectMode}
            onOpenLogin={() => setShowLoginModal(true)}
            signedInLabel={signedInLabel}
          />
          <LoginModal
            isOpen={showLoginModal}
            onClose={() => setShowLoginModal(false)}
            auth={auth}
          />
          {showManualHostRejoin && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(5, 8, 20, 0.98)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10002,
              }}
            >
              <div
                style={{
                  backgroundColor: '#0b1020',
                  border: '2px solid #fbbf24',
                  borderRadius: '16px',
                  padding: '28px',
                  width: 'min(560px, 92vw)',
                  boxShadow: '0 0 40px rgba(251, 191, 36, 0.18)',
                }}
              >
                <h2 style={{ marginTop: 0, color: '#fbbf24' }}>Host Multiplayer</h2>
                <div style={{ color: '#94a3b8', marginBottom: '16px', lineHeight: 1.4 }}>
                  Create a new room, or rejoin an existing room by code using the saved host record.
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ns-button ns-button--primary"
                    disabled={isManualHostRejoining}
                    onClick={handleCreateNewHostRoom}
                  >
                    Create New Room
                  </button>
                  <div style={{ color: '#64748b', fontSize: '12px' }}>or</div>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '18px' }}>
                  <input
                    value={manualHostRoomCode}
                    onChange={(e) => setManualHostRoomCode(e.target.value)}
                    placeholder="ABC123"
                    className="ns-input"
                    style={{
                      flex: 1,
                      fontFamily: 'monospace',
                      letterSpacing: '4px',
                      textTransform: 'uppercase',
                    }}
                    maxLength={6}
                    disabled={isManualHostRejoining}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleManualHostRejoin();
                      }
                    }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ns-button ns-button--ghost"
                    disabled={isManualHostRejoining}
                    onClick={() => {
                      setShowManualHostRejoin(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="ns-button ns-button--primary"
                    disabled={isManualHostRejoining}
                    onClick={handleManualHostRejoin}
                  >
                    {isManualHostRejoining ? 'Rejoining…' : 'Rejoin Existing'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {pendingMultiplayerSession && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(5, 8, 20, 0.98)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10001,
              }}
            >
              <div
                style={{
                  backgroundColor: '#0b1020',
                  border: '2px solid #14b8a6',
                  borderRadius: '16px',
                  padding: '32px',
                  width: 'min(560px, 92vw)',
                  boxShadow: '0 0 40px rgba(20, 184, 166, 0.25)',
                }}
              >
                <h2 style={{ marginTop: 0, color: '#14b8a6' }}>Reconnect?</h2>
                <div style={{ color: '#94a3b8', marginBottom: '20px', lineHeight: 1.4 }}>
                  Saved multiplayer session found for room <strong style={{ color: '#e5e7eb' }}>{pendingMultiplayerSession.roomCode}</strong>
                  {' '}as <strong style={{ color: '#e5e7eb' }}>{pendingMultiplayerSession.playerName}</strong>
                  {pendingMultiplayerSession.isHost ? ' (Host)' : ''}.
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button
                    onClick={handleForgetMultiplayerSession}
                    disabled={isResumingMultiplayer}
                    className="ns-button ns-button--ghost"
                  >
                    Forget
                  </button>
                  <button
                    onClick={handleResumeMultiplayerSession}
                    disabled={isResumingMultiplayer}
                    className="ns-button ns-button--primary"
                  >
                    {isResumingMultiplayer ? 'Reconnecting…' : 'Reconnect'}
                  </button>
                </div>
              </div>
            </div>
          )}
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'host-lobby':
      return (
        <>
          <HostLobby
            roomCode={roomCode}
            players={multiplayer.room?.players || []}
            onlinePlayerIds={multiplayer.onlinePlayerIds}
            connectionStatus={multiplayer.connectionStatus}
            onStartGame={handleHostStartGame}
            onCancel={() => {
              multiplayer.disconnect();
              localStorage.removeItem('multiplayer-session');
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
            initialRoomCode={roomCode}
          />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'player-game':
      return (
        <>
          <PlayerView
            roomCode={roomCode}
            roomId={multiplayer.roomId}
            playerId={playerId}
            playerName={playerName}
            room={multiplayer.room}
            gameState={gameState}
            selectFaction={multiplayer.selectFaction}
            toggleReady={multiplayer.toggleReady}
            sendAction={multiplayer.sendAction}
            isConnected={multiplayer.isConnected}
            onLeave={() => {
              multiplayer.disconnect();
              localStorage.removeItem('multiplayer-session');
              setAppMode('selection');
            }}
          />
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

    case 'metrics':
      return (
        <>
          <MetricsDashboard
            onBack={() => {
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
              roomCode={roomCode}
              toast={toast}
              auth={auth}
              onOpenLogin={() => setShowLoginModal(true)}
            />
            <LoginModal
              isOpen={showLoginModal}
              onClose={() => setShowLoginModal(false)}
              auth={auth}
            />
            <AudioControls />
            <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
          </>
        );
      }
      // Show loading state while game state loads
      return (
        <>
          <div style={{
            minHeight: '100vh',
            backgroundColor: '#050814',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <div style={{
              backgroundColor: '#0b1020',
              border: '2px solid #fbbf24',
              borderRadius: '16px',
              padding: '40px',
              textAlign: 'center',
            }}>
              <div style={{
                fontSize: '48px',
                marginBottom: '16px',
                animation: 'pulse 2s infinite',
              }}>
                🎲
              </div>
              <h2 style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#fbbf24',
                marginBottom: '8px',
              }}>
                Loading Game...
              </h2>
              <p style={{ color: '#94a3b8' }}>
                Restoring game state
              </p>
            </div>
          </div>
          <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        </>
      );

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
              auth={auth}
              onOpenLogin={() => setShowLoginModal(true)}
            />
            <LoginModal
              isOpen={showLoginModal}
              onClose={() => setShowLoginModal(false)}
              auth={auth}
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
