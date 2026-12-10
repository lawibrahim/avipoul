import { useState, useEffect, useCallback, useRef } from 'react';
import { useConnectivity } from '../contexts/ConnectivityContext';

interface OfflineDataResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useOfflineData<T>(fetcher: () => Promise<T>): OfflineDataResult<T> {
  const { isOnline } = useConnectivity();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const load = useCallback(() => {
    return fetcherRef
      .current()
      .then((result) => {
        setError(null);
        setData(result);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Erreur de chargement');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    await load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load, isOnline]);

  return { data, loading, error, refetch };
}
