import { useEffect, useRef, useCallback } from 'react';
import { supabaseBrowser as supabase } from '../lib/supabaseBrowser';
import { CombatUnit, CombatStep } from '../types';
import { RealtimeChannel } from '@supabase/supabase-js';

interface BattleState {
  attackerId: string;
  defenderId: string;
  attackerFleet: CombatUnit[];
  defenderFleet: CombatUnit[];
  currentStep: CombatStep;
  currentRound: number;
  attackerRolls: number[];
  defenderRolls: number[];
  afbRolls: { attacker: number[]; defender: number[] };
  spaceCannonRolls: { attacker: number[]; defender: number[] };
  attackerRetreating: boolean;
  defenderRetreating: boolean;
}

interface UseBattleSyncOptions {
  roomId: string | null;
  onBattleUpdate: (state: BattleState) => void;
  enabled: boolean;
}

export function useBattleSync({ roomId, onBattleUpdate, enabled }: UseBattleSyncOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const battleIdRef = useRef<string | null>(null);

  // Subscribe to battle updates
  useEffect(() => {
    if (!enabled || !roomId) return;

    const channel = supabase
      .channel(`battle:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'battles',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          console.log('[Battle Sync] Received update:', payload);
          
          if (payload.new && 'battle_state' in payload.new) {
            const state = payload.new.battle_state as BattleState;
            battleIdRef.current = payload.new.id as string;
            onBattleUpdate(state);
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      channel.unsubscribe();
    };
  }, [roomId, enabled, onBattleUpdate]);

  // Sync battle state to database
  const syncBattle = useCallback(async (state: BattleState) => {
    if (!roomId) {
      console.warn('[Battle Sync] No room ID');
      return;
    }

    try {
      const battleData = {
        room_id: roomId,
        attacker_id: state.attackerId,
        defender_id: state.defenderId,
        battle_state: state,
        updated_at: new Date().toISOString(),
      };

      if (battleIdRef.current) {
        // Update existing battle
        const { error } = await supabase
          .from('battles')
          .update(battleData)
          .eq('id', battleIdRef.current);

        if (error) {
          console.error('[Battle Sync] Update error:', error);
        } else {
          console.log('[Battle Sync] Battle updated');
        }
      } else {
        // Create new battle
        const { data, error } = await supabase
          .from('battles')
          .insert(battleData)
          .select()
          .single();

        if (error) {
          console.error('[Battle Sync] Insert error:', error);
        } else if (data) {
          battleIdRef.current = data.id;
          console.log('[Battle Sync] Battle created:', data.id);
        }
      }
    } catch (error) {
      console.error('[Battle Sync] Sync error:', error);
    }
  }, [roomId]);

  // Load existing battle
  const loadBattle = useCallback(async () => {
    if (!roomId) return null;

    try {
      const { data, error } = await supabase
        .from('battles')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        if (error.code !== 'PGRST116') { // Not found is okay
          console.error('[Battle Sync] Load error:', error);
        }
        return null;
      }

      if (data) {
        battleIdRef.current = data.id;
        console.log('[Battle Sync] Battle loaded:', data.id);
        return data.battle_state as BattleState;
      }

      return null;
    } catch (error) {
      console.error('[Battle Sync] Load error:', error);
      return null;
    }
  }, [roomId]);

  // Clear battle
  const clearBattle = useCallback(async () => {
    if (!battleIdRef.current) return;

    try {
      await supabase
        .from('battles')
        .delete()
        .eq('id', battleIdRef.current);

      battleIdRef.current = null;
      console.log('[Battle Sync] Battle cleared');
    } catch (error) {
      console.error('[Battle Sync] Clear error:', error);
    }
  }, []);

  return {
    syncBattle,
    loadBattle,
    clearBattle,
    battleId: battleIdRef.current,
  };
}
