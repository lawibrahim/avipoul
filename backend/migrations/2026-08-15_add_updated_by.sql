-- Traçabilité des conflits « last-write-wins » : identité de l'auteur de la
-- dernière modification (le « gagnant » d'un conflit de sync).
-- updated_by est renseigné côté serveur par les services d'update à partir de
-- l'utilisateur authentifié (jamais fourni par le client).
ALTER TABLE parametrages ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE cycles       ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE vaccinations ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE depenses     ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE clients      ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE ventes       ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE risques      ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ventes_updated_by_idx       ON ventes(updated_by);
CREATE INDEX IF NOT EXISTS depenses_updated_by_idx     ON depenses(updated_by);
CREATE INDEX IF NOT EXISTS vaccinations_updated_by_idx ON vaccinations(updated_by);
