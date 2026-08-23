-- Migration : Prix unitaire produits vétérinaires + quantite_utilisee vaccinations
-- Date : 22 août 2026

-- 1. Prix unitaire sur produits_veterinaires
ALTER TABLE produits_veterinaires
  ADD COLUMN IF NOT EXISTS prix_unitaire integer NOT NULL DEFAULT 0;

-- 2. Quantité utilisée sur vaccinations (pour tracker la consommation)
ALTER TABLE vaccinations
  ADD COLUMN IF NOT EXISTS quantite_utilisee integer;
