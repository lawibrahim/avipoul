-- Migration: Registre des appareils pour la barrière de synchronisation (clôture)
-- Date: 2026-08-13
-- Table : devices — suit le dernier battement de cœur (last_seen_at) et la
-- dernière synchronisation complète (last_sync_at) de chaque appareil.
-- La clôture d'un cycle est bloquée tant qu'un appareil d'un membre de
-- l'équipe concerné par le cycle n'a pas synchronisé récemment.

CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  last_sync_at timestamptz,
  pending_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS devices_user_idx ON devices(user_id);

DROP TRIGGER IF EXISTS devices_set_updated_at ON devices;
CREATE TRIGGER devices_set_updated_at
  BEFORE UPDATE ON devices
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
