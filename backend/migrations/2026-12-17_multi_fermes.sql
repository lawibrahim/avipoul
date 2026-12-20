-- Migration: Multi-fermes (MULTI-FERMES-001)
-- Date: 2026-12-17
-- Objet : table `fermes`, rattachement des utilisateurs et des donnees racine a
-- une ferme, journal des acces support du superadmin.
--
-- Regles :
--   - superadmin  : ferme_id NULL (compte plateforme, cree uniquement par le seed) ;
--   - admin, comptable, employe : ferme_id NOT NULL (une seule ferme par compte) ;
--   - les donnees metier rattachees par un parent (cycle_id, user_id...) suivent
--     la ferme de leur parent ; les tables racine portent ferme_id directement.
--
-- Idempotente : peut etre rejouee sans erreur (IF NOT EXISTS / IF NOT EXISTS
-- sur les contraintes via DO).

-- 1. Fermes -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fermes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS fermes_actif_idx ON fermes(actif) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS fermes_set_updated_at ON fermes;
CREATE TRIGGER fermes_set_updated_at
  BEFORE UPDATE ON fermes
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- 2. users.ferme_id -----------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
CREATE INDEX IF NOT EXISTS users_ferme_idx ON users(ferme_id);

-- 3. Journal support ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS support_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  superadmin_id uuid NOT NULL REFERENCES users(id),
  ferme_id uuid NOT NULL REFERENCES fermes(id),
  action text NOT NULL,
  motif text NOT NULL,
  section text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_audit_logs_ferme_idx ON support_audit_logs(ferme_id);
CREATE INDEX IF NOT EXISTS support_audit_logs_superadmin_idx ON support_audit_logs(superadmin_id);
CREATE INDEX IF NOT EXISTS support_audit_logs_created_idx ON support_audit_logs(created_at DESC);

-- 4. ferme_id sur les tables racine -------------------------------------------
ALTER TABLE clients ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE cycles ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE parametrages ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE produits_veterinaires ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE risques ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE alertes ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE remises_configuration ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE devices ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);
ALTER TABLE conflits ADD COLUMN IF NOT EXISTS ferme_id uuid REFERENCES fermes(id);

CREATE INDEX IF NOT EXISTS clients_ferme_idx ON clients(ferme_id);
CREATE INDEX IF NOT EXISTS cycles_ferme_idx ON cycles(ferme_id);
CREATE INDEX IF NOT EXISTS parametrages_ferme_idx ON parametrages(ferme_id);
CREATE INDEX IF NOT EXISTS produits_veterinaires_ferme_idx ON produits_veterinaires(ferme_id);
CREATE INDEX IF NOT EXISTS risques_ferme_idx ON risques(ferme_id);
CREATE INDEX IF NOT EXISTS alertes_ferme_idx ON alertes(ferme_id);
CREATE INDEX IF NOT EXISTS remises_configuration_ferme_idx ON remises_configuration(ferme_id);
CREATE INDEX IF NOT EXISTS devices_ferme_idx ON devices(ferme_id);
CREATE INDEX IF NOT EXISTS conflits_ferme_idx ON conflits(ferme_id);

-- 5. Reprise des donnees existantes ------------------------------------------
-- Si la base contient deja des utilisateurs/donnees, tout est rattache a une
-- ferme par defaut 'AVIPOUL'. Une base vide ne cree aucune ferme : le premier
-- parcours (inscription) cree la ferme et son admin.
DO $$
DECLARE
  v_ferme uuid;
  v_has_users boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM users) INTO v_has_users;
  IF NOT v_has_users THEN
    RETURN;
  END IF;

  SELECT id INTO v_ferme FROM fermes WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1;
  IF v_ferme IS NULL THEN
    INSERT INTO fermes (nom) VALUES ('AVIPOUL') RETURNING id INTO v_ferme;
  END IF;

  -- Le superadmin ne depend d'aucune ferme.
  UPDATE users SET ferme_id = v_ferme WHERE ferme_id IS NULL AND role <> 'superadmin';

  UPDATE clients SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE cycles SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE parametrages SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE produits_veterinaires SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE risques SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE alertes SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE remises_configuration SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE devices SET ferme_id = v_ferme WHERE ferme_id IS NULL;
  UPDATE conflits SET ferme_id = v_ferme WHERE ferme_id IS NULL;
END $$;

-- 6. Invariant de role strict : superadmin SANS ferme, autres roles AVEC ferme --
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_ferme_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_ferme_role_check
  CHECK (
    (role = 'superadmin' AND ferme_id IS NULL)
    OR (role <> 'superadmin' AND ferme_id IS NOT NULL)
  );

-- 7. Role superadmin autorise par la contrainte historique users_role_check --
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  END IF;
  ALTER TABLE users
    ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'comptable', 'employe', 'superadmin'));
END $$;

-- 8. Numero de cycle unique PAR FERME (la numerotation redemarre a 1 par ferme) --
ALTER TABLE cycles DROP CONSTRAINT IF EXISTS cycles_numero_unique;
DROP INDEX IF EXISTS cycles_numero_unique;
CREATE UNIQUE INDEX IF NOT EXISTS cycles_ferme_numero_uq
  ON cycles(ferme_id, numero_cycle)
  WHERE ferme_id IS NOT NULL;

-- 9. Un seul parametrage actif PAR FERME (et non un seul globalement) ----------
DROP INDEX IF EXISTS parametrages_actif_unique;
CREATE UNIQUE INDEX IF NOT EXISTS parametrages_ferme_actif_uq
  ON parametrages(ferme_id)
  WHERE actif = true AND ferme_id IS NOT NULL;

-- 10. ferme_id obligatoire sur les tables racine metier (apres reprise) -------
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'clients', 'cycles', 'parametrages', 'produits_veterinaires', 'risques',
    'alertes', 'remises_configuration', 'devices', 'conflits'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN ferme_id SET NOT NULL', v_table);
  END LOOP;
END $$;
