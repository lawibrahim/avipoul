import api from './api';

export type UserRole = 'superadmin' | 'admin' | 'comptable' | 'employe';

export interface FermeSummary {
  id: string;
  nom: string;
}

export interface User {
  id: string;
  nom: string;
  prenom?: string;
  email: string;
  telephone?: string;
  adresse?: string;
  role: UserRole;
  actif?: boolean;
  ferme_id?: string | null;
  // Fourni par GET /auth/profil (contrat MULTI-FERMES-001) : null pour un superadmin.
  ferme?: FermeSummary | null;
  photo?: string;
  created_at?: string;
  updated_at?: string;
}

export interface LoginPayload {
  email: string;
  mot_de_passe: string;
}

// Contrat MULTI-FERMES-001 : l'inscription publique crée une ferme et son premier admin.
// Le DTO n'expose ni role, ni ferme_id (jamais de superadmin par cette route).
export interface RegisterPayload {
  nom_ferme: string;
  nom: string;
  prenom?: string;
  email: string;
  mot_de_passe: string;
  telephone?: string;
  adresse?: string;
}

export interface AuthResponse {
  token: string;
  utilisateur: User;
  ferme?: FermeSummary | null;
}

export const authService = {
  login: (data: LoginPayload) =>
    api.post<AuthResponse>('/auth/connexion', data).then((r) => r.data),

  register: (data: RegisterPayload) =>
    api.post<AuthResponse>('/auth/inscription', data).then((r) => r.data),

  getProfile: () =>
    api.get<User>('/auth/profil').then((r) => r.data),

  changePassword: (data: { mot_de_passe_actuel: string; nouveau_mot_de_passe: string }) =>
    api.patch<{ message: string }>('/auth/profil/mot-de-passe', data).then((r) => r.data),
};

export interface OfflineCredential {
  email: string;
  hash: string;
  algo?: 'sha256' | 'fnv';
  user: User;
  saved_at: number;
}

const CREDENTIAL_KEY = 'avipoul_credentials';

type CredentialStore = Record<string, OfflineCredential>;

function loadStore(): CredentialStore {
  try {
    const raw = localStorage.getItem(CREDENTIAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CredentialStore | OfflineCredential;
    if (!parsed || typeof parsed !== 'object') return {};
    if ('hash' in parsed && typeof parsed.email === 'string') {
      return { [parsed.email]: parsed as OfflineCredential };
    }
    return parsed as CredentialStore;
  } catch {
    return {};
  }
}

async function sha256Hash(email: string, password: string): Promise<string> {
  const input = `${email.toLowerCase()}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fnvHash(email, password);
}

function fnvHash(email: string, password: string): string {
  const input = `${email.toLowerCase()}:${password}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

async function hashFor(
  email: string,
  password: string,
): Promise<{ hash: string; algo: 'sha256' | 'fnv' }> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    return { hash: await sha256Hash(email, password), algo: 'sha256' };
  }
  return { hash: fnvHash(email, password), algo: 'fnv' };
}

export async function saveCredential(email: string, password: string, user: User): Promise<void> {
  try {
    const store = loadStore();
    const key = email.toLowerCase();
    const { hash, algo } = await hashFor(email, password);
    store[key] = { email: key, hash, algo, user, saved_at: Date.now() };
    localStorage.setItem(CREDENTIAL_KEY, JSON.stringify(store));
  } catch {
    // silencieux : le login hors-ligne est un bonus, pas un blocage
  }
}

export async function matchCredential(email: string, password: string): Promise<User | null> {
  try {
    const store = loadStore();
    const cred = store[email.toLowerCase()];
    if (!cred) {
      console.warn(
        '[offline] Aucun identifiant local pour',
        email,
        '— comptes enregistrés :',
        Object.keys(store),
      );
      return null;
    }
    if (cred.algo === 'fnv') {
      return fnvHash(email, password) === cred.hash ? cred.user : null;
    }
    const sha = await sha256Hash(email, password);
    if (sha === cred.hash) return cred.user;
    if (!cred.algo && fnvHash(email, password) === cred.hash) return cred.user;
    return null;
  } catch (err) {
    console.warn('[offline] Vérification de l’identifiant local échouée :', err);
    return null;
  }
}
