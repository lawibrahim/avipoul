-- Migration : Poids initiaux/finaux du lot + sources (pour l'Indice de Consommation)
-- Date : 24 août 2026

ALTER TABLE cycles
  ADD COLUMN IF NOT EXISTS poids_initial_g DECIMAL(10, 2) NOT NULL DEFAULT 40;

ALTER TABLE cycles
  ADD COLUMN IF NOT EXISTS poids_initial_source VARCHAR(10) NOT NULL DEFAULT 'default';

ALTER TABLE cycles
  ADD COLUMN IF NOT EXISTS poids_moyen_final_kg DECIMAL(10, 3);

ALTER TABLE cycles
  ADD COLUMN IF NOT EXISTS poids_final_source VARCHAR(10);

-- poids_initial_source : 'default' (40 g par défaut) | 'pesee' (pesée réelle du lot)
-- poids_final_source   : 'pesee' | NULL (non mesuré)
