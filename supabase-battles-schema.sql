-- Add battles table for real-time battle sync
-- Run this in Supabase SQL Editor to add battle support

CREATE TABLE battles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  attacker_id UUID NOT NULL,
  defender_id UUID NOT NULL,
  battle_state JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for performance
CREATE INDEX idx_battles_room_id ON battles(room_id);

-- Enable RLS
ALTER TABLE battles ENABLE ROW LEVEL SECURITY;

-- Allow public access (same as other tables)
CREATE POLICY "Allow public read access to battles" ON battles
  FOR SELECT USING (true);

CREATE POLICY "Allow public insert to battles" ON battles
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public update to battles" ON battles
  FOR UPDATE USING (true);

CREATE POLICY "Allow public delete to battles" ON battles
  FOR DELETE USING (true);

-- Auto-update timestamp
CREATE OR REPLACE FUNCTION update_battle_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER battles_updated_at
  BEFORE UPDATE ON battles
  FOR EACH ROW
  EXECUTE FUNCTION update_battle_timestamp();
