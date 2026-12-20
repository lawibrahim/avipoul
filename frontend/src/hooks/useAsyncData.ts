import { useCallback, useEffect, useState } from 'react';

interface AsyncDataState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Chargement asynchrone avec états chargement / erreur / rechargement.
 * `loader` doit être stable (useCallback) : il porte les paramètres de la requête.
 * Aucun setState synchrone dans l'effet : les états sont posés dans la chaîne de promesses.
 */
export function useAsyncData<T>(
  loader: () => Promise<T>,
  errorMessage = 'Impossible de charger les données.',
): AsyncDataState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loader()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(errorMessage);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loader, errorMessage, version]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((v) => v + 1);
  }, []);

  return { data, loading, error, reload };
}
