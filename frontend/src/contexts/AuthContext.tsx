import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User, authService, matchCredential, saveCredential } from '../services/auth.service';
import { generateUUID } from '../utils/uuid';

const CACHED_USER_KEY = 'avipoul_user';

function loadCachedUser(): User | null {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function isAuthError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { response?: { status?: number } }).response?.status === 401
  );
}

function isNetworkError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { code?: string; message?: string; response?: unknown };
  return !e.response || e.code === 'ERR_NETWORK' || e.message === 'Network Error';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, mot_de_passe: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadCachedUser);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState(() => localStorage.getItem('token') !== null);
  const refreshProfile = useCallback(() => {
    return authService
      .getProfile()
      .then((profile) => {
        const currentUser = loadCachedUser();
        if (currentUser && profile && profile.id !== currentUser.id) {
          return;
        }
        setUser(profile);
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(profile));
      })
      .catch((err) => {
        if (isAuthError(err)) {
          setUser(null);
          setToken(null);
          localStorage.removeItem('token');
          localStorage.removeItem(CACHED_USER_KEY);
        } else {
          const cached = loadCachedUser();
          if (cached) setUser(cached);
        }
      });
  }, []);

  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
      refreshProfile().finally(() => setLoading(false));
    }
  }, [token, refreshProfile]);

  const login = async (email: string, mot_de_passe: string) => {
    try {
      const res = await authService.login({ email, mot_de_passe });
      setToken(res.token);
      setUser(res.utilisateur);
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(res.utilisateur));
      await saveCredential(email, mot_de_passe, res.utilisateur);
    } catch (err) {
      if (isNetworkError(err)) {
        const cachedUser = await matchCredential(email, mot_de_passe);
        if (cachedUser) {
          setToken(`offline:${generateUUID()}`);
          setUser(cachedUser);
          localStorage.setItem(CACHED_USER_KEY, JSON.stringify(cachedUser));
          return;
        }
      }
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem(CACHED_USER_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
