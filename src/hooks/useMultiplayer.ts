import { useState, useEffect, useRef, useCallback } from 'react';

const WS_URL = 'ws://localhost:3002';
const API_URL = 'http://localhost:3001';

export interface MultiplayerRoom {
  code: string;
  players: MultiplayerPlayer[];
  gameState: any;
}

export interface MultiplayerPlayer {
  id: string;
  name: string;
  faction: string | null;
  color: string | null;
  isReady: boolean;
}

export function useMultiplayer() {
  const [isConnected, setIsConnected] = useState(false);
  const [room, setRoom] = useState<MultiplayerRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  // Create a new room (host)
  const createRoom = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/rooms/create`, {
        method: 'POST',
      });
      const data = await response.json();
      return data.roomCode;
    } catch (err) {
      setError('Failed to create room');
      console.error(err);
      return null;
    }
  }, []);

  // Join an existing room (player)
  const joinRoom = useCallback(async (roomCode: string, playerName: string) => {
    try {
      const response = await fetch(`${API_URL}/api/rooms/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, playerName }),
      });
      const data = await response.json();
      
      if (data.success) {
        return data.playerId;
      } else {
        setError(data.error || 'Failed to join room');
        return null;
      }
    } catch (err) {
      setError('Failed to join room');
      console.error(err);
      return null;
    }
  }, []);

  // Connect to WebSocket
  const connect = useCallback((roomCode: string, playerId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return; // Already connected
    }

    const ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
      console.log('[MP] Connected to server');
      setIsConnected(true);
      setError(null);
      
      // Register with room
      ws.send(JSON.stringify({
        type: 'REGISTER',
        roomCode,
        playerId,
      }));
    };
    
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        handleMessage(message);
      } catch (err) {
        console.error('[MP] Error parsing message:', err);
      }
    };
    
    ws.onerror = (error) => {
      console.error('[MP] WebSocket error:', error);
      setError('Connection error');
    };
    
    ws.onclose = () => {
      console.log('[MP] Disconnected from server');
      setIsConnected(false);
      
      // Attempt reconnect after 3 seconds
      reconnectTimeoutRef.current = window.setTimeout(() => {
        console.log('[MP] Attempting reconnect...');
        connect(roomCode, playerId);
      }, 3000);
    };
    
    wsRef.current = ws;
  }, []);

  const handleMessage = (message: any) => {
    switch (message.type) {
      case 'ROOM_STATE':
        setRoom(message.room);
        break;
      case 'PLAYER_JOINED':
      case 'PLAYER_UPDATED':
        setRoom(prev => prev ? { ...prev, players: message.players } : null);
        break;
      case 'GAME_STATE_UPDATED':
        setRoom(prev => prev ? { ...prev, gameState: message.gameState } : null);
        break;
      case 'PLAYER_ACTION':
        // Emit custom event for action handling
        window.dispatchEvent(new CustomEvent('multiplayer-action', { 
          detail: message 
        }));
        break;
    }
  };

  // Send game state update (host)
  const updateGameState = useCallback((roomCode: string, gameState: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'UPDATE_GAME_STATE',
        roomCode,
        payload: gameState,
      }));
    }
  }, []);

  // Send player action
  const sendAction = useCallback((roomCode: string, playerId: string, action: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'PLAYER_ACTION',
        roomCode,
        playerId,
        payload: action,
      }));
    }
  }, []);

  // Select faction
  const selectFaction = useCallback((roomCode: string, playerId: string, faction: string, color: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'SELECT_FACTION',
        roomCode,
        playerId,
        payload: { faction, color },
      }));
    }
  }, []);

  // Disconnect
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    setRoom(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    room,
    error,
    createRoom,
    joinRoom,
    connect,
    disconnect,
    updateGameState,
    sendAction,
    selectFaction,
  };
}
