-- Migration : Contrainte CHECK sur motif pour mouvements_stock
-- Limite les valeurs possibles du champ motif
-- Date : 20 août 2026

-- Supprimer l'ancien CHECK s'il existe
ALTER TABLE mouvements_stock
  DROP CONSTRAINT IF EXISTS chk_motif;

-- Ajouter la contrainte CHECK
ALTER TABLE mouvements_stock
  ADD CONSTRAINT chk_motif
  CHECK (motif IS NULL OR motif IN ('transfert_cycle', 'peremption'));
