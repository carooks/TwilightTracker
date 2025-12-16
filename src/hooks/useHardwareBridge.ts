import { useEffect, useRef, useCallback } from 'react';
import { HardwareEvent } from '../types/hardware';

interface UseHardwareBridgeOptions {
  onAdvanceTurn?: (payload: { controllerId: string; playerSlot?: number; playerId?: string | null }) => void;
  onPass?: (payload: { controllerId: string; playerSlot?: number; playerId?: string | null }) => void;
  onStartTurn?: (payload: { controllerId: string; playerSlot?: number; playerId?: string | null }) => void;
  onEndTurn?: (payload: { controllerId: string; playerSlot?: number; playerId?: string | null }) => void;
  onControllerBound?: (controllerId: string, playerBindings: Record<number, string>) => void;
  onRawEvent?: (event: HardwareEvent) => void;
  wsUrl?: string; // If not provided, uses VITE_HARDWARE_BRIDGE_URL env var or defaults to localhost
  enabled?: boolean; // allow disabling the connection
}

export function useHardwareBridge(options: UseHardwareBridgeOptions = {}) {
  const {
    onAdvanceTurn,
    onPass,
    onStartTurn,
    onEndTurn,
    onControllerBound,
    onRawEvent,
    // IMPORTANT:
    // - This must point to the hardware bridge WebSocket endpoint (server/server.js uses /hardware-ws).
    // - If the web app is served over HTTPS, browsers will block ws:// (mixed content); you must use wss://.
    wsUrl = import.meta.env.VITE_HARDWARE_BRIDGE_URL || 'ws://localhost:3001/hardware-ws',
    enabled = true,
  } = options;

  const resolvedWsUrl = (() => {
    // Auto-upgrade to wss:// when running on an https page to avoid mixed-content failures.
    if (typeof window !== 'undefined' && window.location?.protocol === 'https:' && wsUrl.startsWith('ws://')) {
      return `wss://${wsUrl.slice('ws://'.length)}`;
    }
    return wsUrl;
  })();

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;
  const baseReconnectDelay = 1000;

  // Stable callback refs
  const handlersRef = useRef({
    onAdvanceTurn,
    onPass,
    onStartTurn,
    onEndTurn,
    onControllerBound,
    onRawEvent,
  });

  useEffect(() => {
    handlersRef.current = {
      onAdvanceTurn,
      onPass,
      onStartTurn,
      onEndTurn,
      onControllerBound,
      onRawEvent,
    };
  }, [onAdvanceTurn, onPass, onStartTurn, onEndTurn, onControllerBound, onRawEvent]);

  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const data: HardwareEvent = JSON.parse(event.data);
      const handlers = handlersRef.current;

      // Always call raw event handler if provided
      if (handlers.onRawEvent) {
        handlers.onRawEvent(data);
      }

      // Route to specific handlers based on event type
      const { type, controllerId = '', playerSlot, playerId } = data;
      const payload = { controllerId, playerSlot, playerId };

      switch (type) {
        case 'ADVANCE_TURN':
          if (handlers.onAdvanceTurn) {
            handlers.onAdvanceTurn(payload);
          }
          break;

        case 'PASS':
          if (handlers.onPass) {
            handlers.onPass(payload);
          }
          break;

        case 'START_TURN':
          if (handlers.onStartTurn) {
            handlers.onStartTurn(payload);
          }
          break;

        case 'END_TURN':
          if (handlers.onEndTurn) {
            handlers.onEndTurn(payload);
          }
          break;

        case 'CONTROLLER_BOUND':
          if (handlers.onControllerBound && controllerId && data.playerBindings) {
            handlers.onControllerBound(controllerId, data.playerBindings);
          }
          break;

        case 'HELLO':
          // Acknowledgment from server, ignore or log
          console.log('[Hardware Bridge] Server HELLO received');
          break;

        default:
          // Unknown action type, log for debugging
          console.log('[Hardware Bridge] Unknown event type:', type, data);
      }
    } catch (error) {
      console.error('[Hardware Bridge] Error parsing message:', error);
    }
  }, []);

  const connect = useCallback(() => {
    if (!enabled) {
      console.log('[Hardware Bridge] Connection disabled');
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log('[Hardware Bridge] Already connected');
      return;
    }

    try {
      console.log(`[Hardware Bridge] Connecting to ${resolvedWsUrl}...`);
      const ws = new WebSocket(resolvedWsUrl);

      ws.onopen = () => {
        console.log('[Hardware Bridge] Connected successfully');
        reconnectAttempts.current = 0;
        // Send hello message to confirm connection
        ws.send(JSON.stringify({ type: 'HELLO', timestamp: Date.now() }));
      };

      ws.onmessage = handleMessage;

      ws.onerror = (error) => {
        console.error('[Hardware Bridge] WebSocket error:', error);
      };

      ws.onclose = (event) => {
        console.log(`[Hardware Bridge] Connection closed (code: ${event.code})`);
        wsRef.current = null;

        // Attempt reconnection with exponential backoff
        if (enabled && reconnectAttempts.current < maxReconnectAttempts) {
          const delay = baseReconnectDelay * Math.pow(2, reconnectAttempts.current);
          console.log(`[Hardware Bridge] Reconnecting in ${delay}ms... (attempt ${reconnectAttempts.current + 1}/${maxReconnectAttempts})`);
          
          reconnectTimeoutRef.current = window.setTimeout(() => {
            reconnectAttempts.current++;
            connect();
          }, delay);
        } else if (reconnectAttempts.current >= maxReconnectAttempts) {
          console.error('[Hardware Bridge] Max reconnection attempts reached');
        }
      };

      wsRef.current = ws;
    } catch (error) {
      console.error('[Hardware Bridge] Failed to create WebSocket:', error);
    }
  }, [enabled, resolvedWsUrl, handleMessage]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  // Connect on mount, disconnect on unmount
  useEffect(() => {
    if (enabled) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [enabled, connect, disconnect]);

  return {
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
    connect,
    disconnect,
  };
}
