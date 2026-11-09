-- Cleanup script to remove all test rooms and players
-- Run this in Supabase SQL Editor to start fresh

-- Delete all game states
DELETE FROM game_states;

-- Delete all players
DELETE FROM players;

-- Delete all rooms
DELETE FROM rooms;

-- Verify cleanup
SELECT 'Rooms:', COUNT(*) FROM rooms
UNION ALL
SELECT 'Players:', COUNT(*) FROM players
UNION ALL
SELECT 'Game States:', COUNT(*) FROM game_states;
