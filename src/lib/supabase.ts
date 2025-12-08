import { createClient } from '@supabase/supabase-js';

// These will be set from your Supabase project
// Get them from: https://app.supabase.com/project/_/settings/api
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not found. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env file');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

// Database types
export interface Room {
  id: string;
  code: string;
  host_id: string;
  created_at: string;
  max_players: number;
  status: 'lobby' | 'in-progress' | 'finished';
}

export interface Player {
  id: string;
  room_id: string;
  name: string;
  faction: string;
  color: string;
  is_ready: boolean;
  is_host: boolean;
  joined_at: string;
}

export interface GameState {
  id: string;
  room_id: string;
  state_json: any;
  updated_at: string;
}
