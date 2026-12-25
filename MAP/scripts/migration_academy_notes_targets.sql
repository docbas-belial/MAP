-- Phase 2: ACADEMY custom group labels, LTAD stage mapping,
-- Coach Notes (append-only history), and Structured KPI Targets.
-- Run this migration in Supabase SQL Editor.

-- 1. Optional custom group label & structured LTAD stage on players
ALTER TABLE players
  ADD COLUMN IF NOT EXISTS group_label TEXT;

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS ltad_stage TEXT
    CHECK (
      ltad_stage IS NULL
      OR ltad_stage IN ('fundamentals', 'learn_to_train', 'train_to_train', 'train_to_compete')
    );

-- Optional historical LTAD stage snapshot per season/month
ALTER TABLE player_months
  ADD COLUMN IF NOT EXISTS ltad_stage TEXT
    CHECK (
      ltad_stage IS NULL
      OR ltad_stage IN ('fundamentals', 'learn_to_train', 'train_to_train', 'train_to_compete')
    );

-- 2. Coach Notes (append-only history; visible to player when is_private = FALSE)
CREATE TABLE IF NOT EXISTS player_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  season_id UUID REFERENCES seasons(id) ON DELETE SET NULL,
  org_name TEXT NOT NULL DEFAULT '',
  author_username TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  note_text TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_player_notes_player_created
  ON player_notes (player_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_player_notes_org_created
  ON player_notes (org_name, created_at DESC);

ALTER TABLE player_notes ENABLE ROW LEVEL SECURITY;

-- 3. Structured KPI Targets (linked to KPI_TEST_CATALOG ids)
CREATE TABLE IF NOT EXISTS player_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  season_id UUID REFERENCES seasons(id) ON DELETE SET NULL,
  org_name TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NOT NULL DEFAULT '',
  kpi_key TEXT NOT NULL,
  target_value NUMERIC NOT NULL,
  baseline_value NUMERIC,
  latest_value NUMERIC,
  target_label TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'achieved', 'missed', 'cancelled')),
  target_date DATE,
  achieved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_player_targets_player_status
  ON player_targets (player_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_player_targets_org_status
  ON player_targets (org_name, status);

ALTER TABLE player_targets ENABLE ROW LEVEL SECURITY;
