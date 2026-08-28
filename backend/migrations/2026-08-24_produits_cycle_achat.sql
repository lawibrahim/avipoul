-- Migration : Conserver le cycle d'achat d'un produit vétérinaire
-- Le transfert automatique des résidus réassigne cycle_id au nouveau cycle ;
-- cycle_achat_id garde en permanence le cycle où le produit a été acheté.
-- Date : 24 août 2026

ALTER TABLE produits_veterinaires
  ADD COLUMN IF NOT EXISTS cycle_achat_id UUID;

-- Contrainte FK (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_produits_vet_cycle_achat'
  ) THEN
    ALTER TABLE produits_veterinaires
      ADD CONSTRAINT fk_produits_vet_cycle_achat
      FOREIGN KEY (cycle_achat_id) REFERENCES cycles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Backfill : les produits existants ont été achetés dans leur cycle actuel
UPDATE produits_veterinaires
SET cycle_achat_id = cycle_id
WHERE cycle_achat_id IS NULL AND cycle_id IS NOT NULL;
