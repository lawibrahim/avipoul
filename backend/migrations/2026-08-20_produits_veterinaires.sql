-- Migration : Stock central produits vétérinaires
-- Ajout created_by pour traçabilité
-- Date : 21 août 2026

-- 1. Ajouter created_by à produits_veterinaires
ALTER TABLE produits_veterinaires
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES users(id) ON DELETE SET NULL;

-- 2. Index pour les requêtes de stock par creator
CREATE INDEX IF NOT EXISTS produits_veterinaires_created_by_idx ON produits_veterinaires(created_by);
