-- Protège la propriété « last-write-wins » : le trigger ne surécrit plus
-- systématiquement updated_at. Il conserve une estampille explicitement fournie
-- par le client (sync offline) et ne met now() que lorsque aucune valeur n'a été
-- transmise (cas normal : NEW.updated_at == OLD.updated_at).
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.updated_at IS DISTINCT FROM OLD.updated_at THEN
    NULL;
  ELSE
    NEW.updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;
