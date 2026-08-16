import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import api from '../services/api';
import { hydrateCache } from '../db/hydrate';
import { getLastSyncAt } from '../db/cache';
import { onConnectivityChange, setOnline } from '../db/connectivity';
import { getPendingCount, isReplaying, onReplayChange, onReplayProgressChange, onSyncQueueChange, replayQueue } from '../db/syncQueue';
import { sendHeartbeat } from '../services/sync.service';
import { useAuth } from './AuthContext';

interface ConnectivityContextType {
  isOnline: boolean;
  lastSyncAt: string | null;
  hydrating: boolean;
  hydrate: () => Promise<void>;
  pendingCount: number;
  replaying: boolean;
  syncProgress: number;
  syncError: string | null;
  sync: () => Promise<void>;
}

const ConnectivityContext = createContext<ConnectivityContextType | undefined>(undefined);

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const hydratingRef = useRef(false);
  const syncingRef = useRef(false);

  const hydrate = useCallback(async () => {
    if (!token || hydratingRef.current) return;
    hydratingRef.current = true;
    setHydrating(true);
    try {
      const result = await hydrateCache(user?.role);
      if (result.ok) {
        setLastSyncAt(await getLastSyncAt());
      }
    } catch (err) {
      console.error('[offline] Échec de l’hydratation :', err);
    } finally {
      hydratingRef.current = false;
      setHydrating(false);
    }
  }, [token, user?.role]);

  const sync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncError(null);
    try {
      await api.get('/health', { timeout: 4000 });
      setOnline(true);
      setIsOnline(true);
    } catch {
      setOnline(false);
      setIsOnline(false);
      syncingRef.current = false;
      return;
    }
    try {
      const result = await replayQueue();
      const pending = await getPendingCount().catch(() => 0);
      await sendHeartbeat(pending);
      if (result.ok && (result.replayed > 0 || result.skipped > 0 || result.conflicts > 0)) {
        window.location.reload();
        return;
      }
      if (!result.ok && result.errors.length > 0) {
        setSyncError(result.errors[0] ?? null);
      }
      await hydrate();
    } finally {
      syncingRef.current = false;
    }
  }, [hydrate]);

  useEffect(() => {
    getLastSyncAt().then(setLastSyncAt).catch(() => undefined);
    getPendingCount().then(setPendingCount).catch(() => undefined);
    setReplaying(isReplaying());

    const unsubPending = onSyncQueueChange(setPendingCount);
    const unsubReplay = onReplayChange(setReplaying);
    const unsubProgress = onReplayProgressChange(setSyncProgress);
    const unsub = onConnectivityChange((next) => {
      setIsOnline(next);
      if (next) {
        sync();
      }
    });

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      unsubPending();
      unsubReplay();
      unsubProgress();
      unsub();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [sync]);

  useEffect(() => {
    if (pendingCount > 0 && !isOnline) {
      const id = window.setInterval(async () => {
        try {
          await api.get('/health', { timeout: 4000 });
        } catch {
          // backend encore injoignable — on réessaie au prochain tick
        }
      }, 15000);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [pendingCount, isOnline]);

  useEffect(() => {
    if (!token || !isOnline) return undefined;
    const id = window.setInterval(() => {
      sync();
    }, 120000);
    return () => window.clearInterval(id);
  }, [token, isOnline, sync]);

  useEffect(() => {
    if (token && typeof navigator !== 'undefined' && navigator.onLine) {
      sync();
    }
  }, [token, sync]);

  return (
    <ConnectivityContext.Provider
      value={{ isOnline, lastSyncAt, hydrating, hydrate, pendingCount, replaying, syncProgress, syncError, sync }}
    >
      {children}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity(): ConnectivityContextType {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error('useConnectivity doit être utilisé dans ConnectivityProvider');
  return ctx;
}
