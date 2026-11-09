# Real-time Battle Sync Setup

This guide explains how to enable real-time battle synchronization for multiplayer games.

## What is Battle Sync?

Battle sync allows all players in a multiplayer room to see the same battle state in real-time. When the host:
- Rolls dice
- Assigns casualties  
- Advances combat steps
- Announces/executes retreats

All connected players' screens update instantly via Supabase real-time subscriptions.

## Setup Instructions

### 1. Deploy Database Schema

Run the SQL in `sql/supabase-battles-schema.sql` in your Supabase SQL Editor:

1. Go to your Supabase project dashboard
2. Click "SQL Editor" in the left sidebar
3. Click "New Query"
4. Copy the contents of `sql/supabase-battles-schema.sql`
5. Paste into the editor
6. Click "Run"

This will create:
- `battles` table with JSONB battle state storage
- Row Level Security (RLS) policies for public access
- Auto-timestamp trigger
- Performance indexes

### 2. Verify Real-time is Enabled

1. In Supabase dashboard, go to "Database" → "Replication"
2. Ensure the `battles` table is checked under "Tables to replicate"
3. If not, enable it

### 3. Test Battle Sync

1. Host a multiplayer game
2. Navigate to Battles tab
3. Click "Multiplayer Battle"
4. Configure a battle and start it
5. On another device/browser, join the same room
6. Both screens should show identical battle state
7. When host rolls dice or advances steps, player screen updates instantly

## How It Works

### Architecture

```
Host Browser                    Supabase                Player Browser
    |                               |                           |
    |-- syncBattle(state) --------->|                           |
    |                               |                           |
    |                               |--- postgres_changes ----->|
    |                               |                           |
    |                               |<--- onBattleUpdate --------|
```

### Components

- **battles table**: Stores current battle state as JSONB
- **useBattleSync hook**: Manages sync and subscriptions
- **MultiplayerBattleSimulator**: Integrates sync into battle UI

### State Synced

- Selected attacker/defender
- Fleet compositions (ships + damage)
- Current combat step (anti-fighter, space-cannon, combat, etc.)
- Current round number
- Dice rolls (attacker, defender, AFB, space cannon)
- Retreat status (both players)

### Performance

- Only host writes to database (source of truth)
- Players receive updates via WebSocket (near-instant)
- Battle state is ~5-10KB compressed JSONB
- Debounced to avoid excessive updates

## Troubleshooting

### Battle not syncing?

1. Check browser console for errors
2. Verify `roomId` is passed to BattlesPanel
3. Ensure battles table exists in Supabase
4. Check real-time is enabled for battles table

### Sync lag?

1. Check internet connection
2. Verify Supabase region is close to players
3. Look for rate limiting in Supabase logs

### State conflicts?

- Host is always source of truth
- Players' inputs are disabled
- If desync occurs, refresh browser to reload from database

## Files Modified

- `src/hooks/useBattleSync.ts` - NEW: Battle sync hook
- `src/components/MultiplayerBattleSimulator.tsx` - Integrated sync
- `src/components/BattlesPanel.tsx` - Pass roomId prop
- `src/hooks/useSupabaseMultiplayer.ts` - Export roomId
- `sql/supabase-battles-schema.sql` - NEW: Database schema

## Future Enhancements

- Optimistic updates for host (immediate UI feedback)
- Battle history/replay from database
- Spectator mode (read-only battle viewing)
- Battle analytics and statistics
