import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseBrowserClient, supabaseBrowserConfigError } from '../lib/supabaseBrowser';
import {
  CONTROLLER_EVENT,
  controllerTopic,
  createPressDeduper,
  parseControllerPress,
  type ControllerPress,
} from '../lib/controllerChannel';

type PressHandler = (payload: { controllerId: string; playerSlot?: number; playerId?: string | null }) => void;

export type ControllerChannelStatus = 'off' | 'connecting' | 'connected' | 'error';

interface UseControllerChannelOptions {
  tableCode: string;
  enabled: boolean;
  onAdvanceTurn?: PressHandler;
  onPass?: PressHandler;
  onStartTurn?: PressHandler;
  onEndTurn?: PressHandler;
  onPress?: (press: ControllerPress) => void;
}

/**
 * Listens for wireless controller presses on the table's Supabase Realtime
 * broadcast channel. Replaces the old Railway WebSocket bridge.
 */
export function useControllerChannel({
  tableCode,
  enabled,
  onAdvanceTurn,
  onPass,
  onStartTurn,
  onEndTurn,
  onPress,
}: UseControllerChannelOptions) {
  const [status, setStatus] = useState<ControllerChannelStatus>('off');
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const handlersRef = useRef({ onAdvanceTurn, onPass, onStartTurn, onEndTurn, onPress });
  useEffect(() => {
    handlersRef.current = { onAdvanceTurn, onPass, onStartTurn, onEndTurn, onPress };
  }, [onAdvanceTurn, onPass, onStartTurn, onEndTurn, onPress]);

  useEffect(() => {
    if (!enabled || !tableCode) {
      setStatus('off');
      setError(null);
      return;
    }
    if (supabaseBrowserConfigError) {
      setStatus('error');
      setError(supabaseBrowserConfigError);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const accept = createPressDeduper();
    setStatus('connecting');
    setError(null);

    // self: true so the panel's "Test press" button echoes back to this browser.
    const channel = supabase.channel(controllerTopic(tableCode), {
      config: { broadcast: { self: true } },
    });

    channel.on('broadcast', { event: CONTROLLER_EVENT }, (message) => {
      const press = parseControllerPress(message.payload);
      if (!press) {
        console.warn('[Controllers] Ignoring malformed press:', message.payload);
        return;
      }
      if (!accept(press)) return;

      const h = handlersRef.current;
      h.onPress?.(press);
      const payload = { controllerId: press.controllerId, playerSlot: press.playerSlot, playerId: null };
      switch (press.action) {
        case 'ADVANCE_TURN': h.onAdvanceTurn?.(payload); break;
        case 'PASS': h.onPass?.(payload); break;
        case 'START_TURN': h.onStartTurn?.(payload); break;
        case 'END_TURN': h.onEndTurn?.(payload); break;
      }
    });

    channel.subscribe((state, err) => {
      if (state === 'SUBSCRIBED') {
        setStatus('connected');
        setError(null);
      } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
        // supabase-js keeps retrying on its own; just surface the state.
        setStatus('error');
        setError(err?.message || state);
      } else if (state === 'CLOSED') {
        setStatus('off');
      }
    });
    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [enabled, tableCode]);

  /** Send a press exactly as a controller would, for testing without hardware. */
  const sendTestPress = useCallback(async (controllerId: string, playerSlot: number, action: ControllerPress['action'] = 'ADVANCE_TURN') => {
    const channel = channelRef.current;
    if (!channel) return 'not connected';
    return channel.send({
      type: 'broadcast',
      event: CONTROLLER_EVENT,
      payload: { controllerId, playerSlot, action, seq: Date.now(), timestamp: Date.now() },
    });
  }, []);

  return { status, isConnected: status === 'connected', error, sendTestPress };
}
