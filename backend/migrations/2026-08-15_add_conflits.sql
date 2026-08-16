-- Migration: Conflits last-write-wins partagés entre tous les appareils
-- Date: 2026-08-15
-- But : stocker côté serveur les conflits LWW détectés par un appareil pour
--       qu'ils soient visibles par tous les comptes (admin, employé, comptable)
--       même après clôture du cycle.

CREATE TABLE IF NOT EXISTS conflits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL,
  record_id text NOT NULL,
  field text NOT NULL,
  local_value jsonb,
  server_value jsonb,
  local_updated_at timestamptz,
  server_updated_at timestamptz,
  local_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  server_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Pour les bases déjà existantes (migration incrémentale idempotente)
ALTER TABLE conflits
  ADD COLUMN IF NOT EXISTS local_user_id uuid REFERENCES users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS conflits_dedup_key
  ON conflits (entity, record_id, field, local_value, server_value);

CREATE INDEX IF NOT EXISTS conflits_record_idx
  ON conflits (entity, record_id);
