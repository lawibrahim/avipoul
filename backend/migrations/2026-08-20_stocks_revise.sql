-- Migration : Révision du module Stocks
-- Ajout de sous_type et motif à mouvements_stock
-- Date : 20 août 2026

-- 1. Ajouter la colonne sous_type (nullable pour rétro compatibilité)
ALTER TABLE mouvements_stock
  ADD COLUMN IF NOT EXISTS sous_type text;

-- 2. Ajouter la colonne motif (nullable) pour tracer l'origine du mouvement
-- Valeurs possibles : NULL (achat/distribution normal), 'transfert_cycle', 'peremption'
ALTER TABLE mouvements_stock
  ADD COLUMN IF NOT EXISTS motif text;

-- 3. Index pour les requêtes de stock disponible par sous-type
CREATE INDEX IF NOT EXISTS mouvements_stock_sous_type_idx ON mouvements_stock(type_stock, sous_type);
