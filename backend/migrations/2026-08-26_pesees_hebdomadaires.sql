-- Migration : Pesées hebdomadaires
-- Date : 26 août 2026

CREATE TABLE IF NOT EXISTS pesees_hebdomadaires (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id      UUID NOT NULL REFERENCES cycles(id) ON DELETE CASCADE,
  semaine       INTEGER NOT NULL,
  poids_moyen_kg DECIMAL(6,3) NOT NULL,
  date_pesee    DATE NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pesees_hebdo_semaine_check CHECK (semaine >= 1 AND semaine <= 6),
  UNIQUE(cycle_id, semaine)
);

CREATE INDEX IF NOT EXISTS idx_pesees_hebdo_cycle_id ON pesees_hebdomadaires(cycle_id);

DROP TRIGGER IF EXISTS pesees_hebdo_set_updated_at ON pesees_hebdomadaires;
CREATE TRIGGER pesees_hebdo_set_updated_at
  BEFORE UPDATE ON pesees_hebdomadaires
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
