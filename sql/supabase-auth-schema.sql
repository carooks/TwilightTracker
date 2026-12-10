-- Twilight Imperium Tracker - Accounts, Game Archive, and Player Claims
-- Run this in your Supabase SQL Editor AFTER supabase-schema.sql.
--
-- What this adds:
--   * profiles         — one row per signed-in user (display name shown on leaderboards)
--   * completed_games  — full snapshot of every finished game (persisted forever)
--   * player_claims    — a signed-in user "claims" a player-slot in a completed game
--                        so their legacy stats can be aggregated across all games.
--
-- Auth uses Supabase's built-in auth.users. We use email magic links, so no
-- password columns are needed here.
--
-- Enable UUID extension (safe to re-run)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =========================================================================
-- profiles
-- =========================================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_display_name ON profiles(display_name);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Anyone signed in can read all profiles (needed for the Compare view).
DROP POLICY IF EXISTS "Profiles readable by all authenticated users" ON profiles;
CREATE POLICY "Profiles readable by all authenticated users"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- A user can insert only their own profile row.
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
CREATE POLICY "Users can insert their own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- A user can update only their own profile.
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- =========================================================================
-- completed_games
--   Every finished game gets one row. game_snapshot holds the full GameState
--   JSON so the UI can rebuild everything (players, VPs, battles, objectives).
--   host_user_id is NULL for games archived while nobody was signed in.
-- =========================================================================
CREATE TABLE IF NOT EXISTS completed_games (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  host_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  duration_ms BIGINT NOT NULL DEFAULT 0,
  total_rounds INTEGER NOT NULL DEFAULT 0,
  player_count INTEGER NOT NULL DEFAULT 0,
  -- Denormalized winner info for cheap listing.
  winner_player_id TEXT,
  winner_name TEXT,
  winner_faction TEXT,
  winner_vp INTEGER,
  -- Denormalized array of player-slot descriptors so the archive list can
  -- render "Claim as me" buttons without loading the full snapshot.
  -- Shape: [{ id: string, name: string, faction: string, color: string, victoryPoints: number }]
  players_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  game_snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_completed_games_ended_at ON completed_games(ended_at DESC);
CREATE INDEX IF NOT EXISTS idx_completed_games_host_user_id ON completed_games(host_user_id);

ALTER TABLE completed_games ENABLE ROW LEVEL SECURITY;

-- Everyone (even anonymous) can read completed games — this is public archive data.
DROP POLICY IF EXISTS "Completed games are publicly readable" ON completed_games;
CREATE POLICY "Completed games are publicly readable"
  ON completed_games FOR SELECT
  USING (true);

-- Anyone can insert a completed game (host may be anonymous during transition).
-- If signed in, host_user_id must match auth.uid(); if anonymous, must be NULL.
DROP POLICY IF EXISTS "Anyone can archive a completed game" ON completed_games;
CREATE POLICY "Anyone can archive a completed game"
  ON completed_games FOR INSERT
  WITH CHECK (
    (auth.uid() IS NULL AND host_user_id IS NULL)
    OR (auth.uid() IS NOT NULL AND host_user_id = auth.uid())
    OR (auth.uid() IS NOT NULL AND host_user_id IS NULL)
  );

-- The host of a game can delete it if they change their mind.
DROP POLICY IF EXISTS "Host can delete their own completed game" ON completed_games;
CREATE POLICY "Host can delete their own completed game"
  ON completed_games FOR DELETE
  TO authenticated
  USING (host_user_id = auth.uid());

-- =========================================================================
-- player_claims
--   A signed-in user claims a specific player-slot in a specific completed
--   game. This is what powers "legacy stats" — aggregate over all rows where
--   user_id = me.
--
--   player_slot_id is the Player.id string from the game_snapshot (e.g. the
--   uuid or nano-id used inside the JSON), NOT a database FK.
-- =========================================================================
CREATE TABLE IF NOT EXISTS player_claims (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_game_id UUID NOT NULL REFERENCES completed_games(id) ON DELETE CASCADE,
  player_slot_id TEXT NOT NULL,
  player_name_at_claim TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Only one user can own a given slot in a given game.
  UNIQUE (completed_game_id, player_slot_id)
);

CREATE INDEX IF NOT EXISTS idx_player_claims_user_id ON player_claims(user_id);
CREATE INDEX IF NOT EXISTS idx_player_claims_game_id ON player_claims(completed_game_id);

ALTER TABLE player_claims ENABLE ROW LEVEL SECURITY;

-- All signed-in users can see all claims so we can render "Claimed by @alice"
-- badges on the archive list and power the Compare view.
DROP POLICY IF EXISTS "Claims readable by all authenticated users" ON player_claims;
CREATE POLICY "Claims readable by all authenticated users"
  ON player_claims FOR SELECT
  TO authenticated
  USING (true);

-- A user can claim a slot only as themselves.
DROP POLICY IF EXISTS "Users can insert their own claims" ON player_claims;
CREATE POLICY "Users can insert their own claims"
  ON player_claims FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- A user can release (delete) only their own claims.
DROP POLICY IF EXISTS "Users can release their own claims" ON player_claims;
CREATE POLICY "Users can release their own claims"
  ON player_claims FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- =========================================================================
-- Convenience view: per-user aggregated legacy stats.
--   Roll-up over every claim a user has made, joining the game snapshot for
--   the underlying facts. RLS on the base tables still applies.
-- =========================================================================
CREATE OR REPLACE VIEW user_legacy_stats AS
SELECT
  pc.user_id,
  COUNT(*)::int                                                 AS games_played,
  SUM(CASE WHEN cg.winner_player_id = pc.player_slot_id THEN 1 ELSE 0 END)::int
                                                                AS wins,
  ROUND(
    AVG(
      COALESCE(
        (
          SELECT (p->>'victoryPoints')::numeric
          FROM jsonb_array_elements(cg.players_summary) AS p
          WHERE p->>'id' = pc.player_slot_id
          LIMIT 1
        ),
        0
      )
    )::numeric,
    2
  )                                                             AS avg_vp,
  MAX(
    COALESCE(
      (
        SELECT (p->>'victoryPoints')::numeric
        FROM jsonb_array_elements(cg.players_summary) AS p
        WHERE p->>'id' = pc.player_slot_id
        LIMIT 1
      ),
      0
    )
  )::int                                                        AS best_vp,
  SUM(cg.duration_ms)::bigint                                   AS total_time_ms,
  MAX(cg.ended_at)                                              AS last_played_at
FROM player_claims pc
JOIN completed_games cg ON cg.id = pc.completed_game_id
GROUP BY pc.user_id;

-- Views inherit RLS from their base tables in Postgres, but expose only what
-- the querying user is allowed to see.

-- Done. Reload the app; signed-in users can now archive, claim, and view stats.
