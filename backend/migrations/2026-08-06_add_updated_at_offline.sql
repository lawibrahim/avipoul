-- Migration: Ajout updated_at pour la couche hors-ligne (last-write-wins)
-- Date: 2026-08-06
-- Tables concernées : mortalites, mouvements_stock, depenses
-- (les autres tables clés ont déjà updated_at + trigger set_updated_at)

ALTER TABLE mortalites
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE mouvements_stock
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE depenses
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS mortalites_set_updated_at ON mortalites;
CREATE TRIGGER mortalites_set_updated_at
  BEFORE UPDATE ON mortalites
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS mouvements_stock_set_updated_at ON mouvements_stock;
CREATE TRIGGER mouvements_stock_set_updated_at
  BEFORE UPDATE ON mouvements_stock
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS depenses_set_updated_at ON depenses;
CREATE TRIGGER depenses_set_updated_at
  BEFORE UPDATE ON depenses
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
