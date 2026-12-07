-- Migration: Add competition statistics token and cache columns to players table
ALTER TABLE players
  ADD COLUMN IF NOT EXISTS stats_token TEXT,
  ADD COLUMN IF NOT EXISTS stats_cache JSONB,
  ADD COLUMN IF NOT EXISTS stats_synced_at TIMESTAMPTZ;

-- Optional index for faster lookup of players with competition stats
CREATE INDEX IF NOT EXISTS idx_players_stats_token
  ON players (id)
  WHERE stats_token IS NOT NULL;
