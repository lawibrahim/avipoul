-- Migration : Lier produits vétérinaires aux cycles pour le suivi des dépenses
-- Date : 22 août 2026

-- 1. Ajouter cycle_id sur produits_veterinaires
ALTER TABLE produits_veterinaires
  ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES cycles(id) ON DELETE SET NULL;

-- 2. Index pour les requêtes par cycle
CREATE INDEX IF NOT EXISTS produits_veterinaires_cycle_id_idx ON produits_veterinaires(cycle_id);
