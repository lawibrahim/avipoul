import axios, { type AxiosError } from 'axios';
import { db, type SyncQueueRecord, type MyWriteRecord, type ConflitRecord } from './database';
import { isOnline, setOnline } from './connectivity';
import { writeMutationToCache } from './cache';
import { saveConflits, conflitDedupKey } from './conflits';
import { generateUUID } from '../utils/uuid';

export type MutationOperation = SyncQueueRecord['operation'];

export interface MutationInput {
  entity: string;
  operation: MutationOperation;
  url: string;
  method: string;
  payload?: unknown;
}

export interface ReplayResult {
  ok: boolean;
  replayed: number;
  skipped: number;
  conflicts: number;
  errors: string[];
}

type PendingListener = (pending: number) => void;
type ReplayListener = (replaying: boolean) => void;
type ProgressListener = (percent: number) => void;

const pendingListeners = new Set<PendingListener>();
const replayListeners = new Set<ReplayListener>();
const progressListeners = new Set<ProgressListener>();

export function onSyncQueueChange(fn: PendingListener): () => void {
  pendingListeners.add(fn);
  return () => {
    pendingListeners.delete(fn);
  };
}

export function onReplayChange(fn: ReplayListener): () => void {
  replayListeners.add(fn);
  return () => {
    replayListeners.delete(fn);
  };
}

export function onReplayProgressChange(fn: ProgressListener): () => void {
  progressListeners.add(fn);
  return () => {
    progressListeners.delete(fn);
  };
}

function notifyPending(): void {
  getPendingCount()
    .then((count) => pendingListeners.forEach((fn) => fn(count)))
    .catch(() => undefined);
}

function notifyReplay(next: boolean): void {
  replayListeners.forEach((fn) => fn(next));
}

function notifyProgress(percent: number): void {
  progressListeners.forEach((fn) => fn(percent));
}

export async function enqueueMutation(m: MutationInput): Promise<void> {
  try {
    await db.syncQueue.add({
      id: generateUUID(),
      entity: m.entity,
      operation: m.operation,
      url: m.url,
      method: m.method,
      payload: m.payload,
      created_at: Date.now(),
      status: 'pending',
    });
    notifyPending();
  } catch (err) {
    console.error('[offline] Écriture dans la file de synchronisation échouée :', err);
  }
}

export async function getPendingCount(): Promise<number> {
  try {
    return await db.syncQueue.where('status').anyOf('pending', 'failed').count();
  } catch {
    return 0;
  }
}

async function pendingActions(): Promise<SyncQueueRecord[]> {
  try {
    return await db.syncQueue
      .where('status')
      .anyOf('pending', 'failed')
      .sortBy('created_at');
  } catch {
    return [];
  }
}

const replayHttp = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

interface ReplayOneResult {
  done: boolean;
  stop: boolean;
  skipped?: boolean;
  error?: string;
}

interface DeleteVerdict {
  action: 'proceed' | 'gone' | 'server-newer';
  server?: Record<string, unknown>;
}

function pathSegments(url: string): string[] {
  return (url.split('?')[0] || '').split('/').filter(Boolean);
}

/**
 * Comparaison « last-write-wins » avant relecture d'une mise à jour : si la
 * version serveur (GET du même enregistrement) porte une estampille updated_at
 * plus récente que la modification locale, la modification locale est ignorée
 * et le cache est rafraîchi avec la version serveur.
 */
async function isServerNewer(item: SyncQueueRecord): Promise<{ newer: boolean; server?: Record<string, unknown> }> {
  const method = (item.method || '').toUpperCase();
  const payload = (item.payload ?? {}) as Record<string, unknown>;
  if (method !== 'PUT' && method !== 'PATCH') return { newer: false };
  if (typeof payload.updated_at !== 'string') return { newer: false };
  if (pathSegments(item.url).length !== 2) return { newer: false };
  try {
    const res = await replayHttp.get<Record<string, unknown>>(item.url, { headers: authHeaders() });
    const server = (res.data ?? {}) as Record<string, unknown>;
    const serverTs = new Date(server.updated_at as string).getTime();
    const localTs = new Date(payload.updated_at).getTime();
    if (Number.isFinite(serverTs) && Number.isFinite(localTs) && serverTs > localTs) {
      return { newer: true, server };
    }
  } catch {
    // GET indisponible ou enregistrement sans updated_at : on laisse le PUT/PATCH s'exécuter
  }
  return { newer: false };
}

function messageOf(err: unknown): string {
  const axiosErr = err as AxiosError<{ message?: string | string[] }>;
  const data = axiosErr.response?.data;
  const msg = data && typeof data === 'object' && 'message' in data ? data.message : undefined;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || axiosErr.message || 'Erreur de synchronisation';
}

/**
 * « Dernier-écrit-gagne » avant relecture d'une suppression :
 * - enregistrement introuvable côté serveur : quelqu'un l'a déjà supprimé,
 *   la suppression locale est considérée comme appliquée (succès) ;
 * - version serveur plus récente que la demande de suppression locale :
 *   la modification distante gagne, la suppression est ignorée et le
 *   conflit journalisé (la version serveur est restaurée dans le cache) ;
 * - sinon la suppression est rejouée normalement.
 * Lève une erreur réseau uniquement si le serveur est injoignable.
 */
/**
 * Entités disposant d'un GET unitaire garanti côté serveur : pour celles-ci,
 * un 404 sur le pré-check signifie « déjà supprimé ailleurs ». Pour les entités
 * dont le GET unitaire est plus récent (stocks, mortalités), un 404 peut aussi
 * venir d'un backend pas encore à jour : on tente alors la suppression, dont
 * l'éventuel 404 reste toléré.
 */
const GET_ID_ENTITIES = new Set([
  'depenses',
  'ventes',
  'clients',
  'alertes',
  'vaccinations',
  'risques',
  'produits-veterinaires',
]);

async function resolveDelete(item: SyncQueueRecord): Promise<DeleteVerdict> {
  try {
    const res = await replayHttp.get<Record<string, unknown>>(item.url, { headers: authHeaders() });
    const server = (res.data ?? {}) as Record<string, unknown>;
    const serverTs = new Date(server.updated_at as string).getTime();
    if (Number.isFinite(serverTs) && serverTs > item.created_at) {
      return { action: 'server-newer', server };
    }
    return { action: 'proceed' };
  } catch (err) {
    const axiosErr = err as AxiosError;
    if (!axiosErr.response) throw err;
    const [entity = ''] = pathSegments(item.url);
    if (axiosErr.response.status === 404 && GET_ID_ENTITIES.has(entity)) {
      return { action: 'gone' };
    }
    // autre erreur sur le GET : on tente quand même la suppression
    return { action: 'proceed' };
  }
}

/**
 * Journalise un conflit « suppression ignorée » : la demande locale de
 * suppression a perdu face à une modification serveur plus récente.
 */
async function logConflitSuppressionIgnoree(
  item: SyncQueueRecord,
  server: Record<string, unknown>,
): Promise<void> {
  try {
    const [entity = '', recordId = ''] = pathSegments(item.url);
    if (!entity || !recordId) return;
    const localUser = cachedLocalUser();
    const serverUser = (server.updatedBy ?? null) as { id?: string; nom?: string; prenom?: string } | null;
    const records: ConflitRecord[] = [
      {
        id: generateUUID(),
        entity,
        recordId,
        field: 'suppression',
        localValue: 'Supprimé',
        serverValue: 'Modification conservée',
        localUpdatedAt: new Date(item.created_at).toISOString(),
        serverUpdatedAt: typeof server.updated_at === 'string' ? server.updated_at : null,
        localUserName: localUser?.nom ?? null,
        localUserId: localUser?.id || null,
        serverUserName: serverUser ? [serverUser.prenom, serverUser.nom].filter(Boolean).join(' ') : null,
        serverUserId: serverUser?.id ?? null,
        createdAt: Date.now(),
      },
    ];
    await saveConflits(records);
    await pushConflitsToServer(records);
  } catch (err) {
    console.error('[offline] Journalisation du conflit de suppression échouée :', err);
  }
}

function skipableAsAlreadyApplied(item: SyncQueueRecord, status: number, message: string): boolean {
  if (
    item.url.startsWith('/cycles/') &&
    item.url.endsWith('/cloture') &&
    status === 400 &&
    /d[eé]j[àa] cl[tô]tur[eé]/.test(message)
  ) {
    return true;
  }
  return false;
}

function cachedLocalUser(): { nom: string; id: string } | null {
  try {
    const raw = localStorage.getItem('avipoul_user');
    if (!raw) return null;
    const u = JSON.parse(raw) as { nom?: string; id?: string };
    if (!u?.nom) return null;
    return { nom: u.nom, id: u.id ?? '' };
  } catch {
    return null;
  }
}

/**
 * Construit un conflit par champ modifié entre l'écriture locale (ignorée ou
 * remplacée) et la version serveur retenue. Ne modifie pas la base : le
 * stockage local (saveConflits) et la publication serveur (pushConflitsToServer)
 * sont laissés à l'appelant.
 */
async function logConflitDiff(input: {
  entity: string;
  recordId: string;
  local: Record<string, unknown>;
  server: Record<string, unknown>;
  localUpdatedAt: string | null;
  serverUpdatedAt: string | null;
}): Promise<ConflitRecord[]> {
  const localUser = cachedLocalUser();
  const serverUser = (input.server.updatedBy ?? null) as { id?: string; nom?: string; prenom?: string } | null;
  const records: ConflitRecord[] = [];
  for (const [field, localValue] of Object.entries(input.local)) {
    if (
      field === 'id' ||
      field === 'updated_at' ||
      field === 'created_at' ||
      field === 'updated_by' ||
      field === 'updatedBy' ||
      field === 'created_by' ||
      field === 'createdBy' ||
      field === 'valide_par' ||
      field.startsWith('local_')
    ) {
      continue;
    }
    const serverValue = input.server[field];
    if (JSON.stringify(localValue) === JSON.stringify(serverValue)) continue;
    records.push({
      id: generateUUID(),
      entity: input.entity,
      recordId: input.recordId,
      field,
      localValue,
      serverValue,
      localUpdatedAt: input.localUpdatedAt,
      serverUpdatedAt: input.serverUpdatedAt,
      localUserName: localUser?.nom ?? null,
      localUserId: localUser?.id || null,
      serverUserName: serverUser
        ? [serverUser.prenom, serverUser.nom].filter(Boolean).join(' ')
        : null,
      serverUserId: serverUser?.id ?? null,
      createdAt: Date.now(),
    });
  }
  return records;
}

/**
 * Publie les conflits détectés sur le serveur pour qu'ils soient visibles par
 * tous les appareils/comptes (le marqueur n'est plus local au détecteur).
 */
export async function pushConflitsToServer(records: ConflitRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    await replayHttp.post(
      '/conflits',
      records.map((r) => ({
        entity: r.entity,
        recordId: r.recordId,
        field: r.field,
        localValue: r.localValue ?? null,
        serverValue: r.serverValue ?? null,
        localUpdatedAt: r.localUpdatedAt ?? null,
        serverUpdatedAt: r.serverUpdatedAt ?? null,
        localUserId: r.localUserId ?? null,
        serverUserId: r.serverUserId ?? null,
      })),
      { headers: authHeaders() },
    );
  } catch (err) {
    console.warn(
      '[offline] Publication des conflits échouée (réessai à la prochaine sync) :',
      (err as AxiosError)?.message,
    );
  }
}

/**
 * Récupère les conflits partagés depuis le serveur et les fusionne dans la base
 * locale (remplace les copies locales déjà publiées, garde les détections non
 * encore publiées et les republie).
 */
export async function refreshConflitsFromServer(): Promise<void> {
  try {
    const legacyReset = (await db.meta.get('conflits_server_reset_v2'))?.value;
    if (legacyReset !== '1') {
      await db.conflits.clear();
      await db.myWrites.clear();
      await db.meta.put({ key: 'conflits_server_reset_v2', value: '1' });
    }

    const res = await replayHttp.get('/conflits', { headers: authHeaders() });
    const rows = res.data;
    if (!Array.isArray(rows)) return;

    const serverRecords: ConflitRecord[] = rows.map((r: Record<string, unknown>) => {
      const u = (r.serverUser ?? null) as { id?: string; prenom?: string; nom?: string } | null;
      const lu = (r.localUser ?? null) as { id?: string; prenom?: string; nom?: string } | null;
      return {
        id: String(r.id),
        entity: String(r.entity),
        recordId: String(r.record_id),
        field: String(r.field),
        localValue: r.local_value ?? null,
        serverValue: r.server_value ?? null,
        localUpdatedAt: (r.local_updated_at as string | null) ?? null,
        serverUpdatedAt: (r.server_updated_at as string | null) ?? null,
        localUserId: (r.local_user_id as string | null) ?? null,
        serverUserId: (r.server_user_id as string | null) ?? null,
        localUserName: lu ? [lu.prenom, lu.nom].filter(Boolean).join(' ') : null,
        serverUserName: u ? [u.prenom, u.nom].filter(Boolean).join(' ') : null,
        createdAt: r.created_at ? new Date(r.created_at as string).getTime() : Date.now(),
      };
    });

    const serverKeys = new Set(serverRecords.map(conflitDedupKey));
    const local = await db.conflits.toArray();
    const localOnly = local.filter((c) => !serverKeys.has(conflitDedupKey(c)));
    if (localOnly.length > 0) {
      await pushConflitsToServer(localOnly);
    }

    await db.conflits.clear();
    await saveConflits([...serverRecords, ...localOnly]);
  } catch (err) {
    console.warn('[offline] Récupération des conflits échouée :', (err as AxiosError)?.message);
  }
}

/**
 * Enregistre un conflit par champ modifié lorsque la relecture ignore une
 * écriture locale (version serveur plus récente). Permet d'afficher ensuite un
 * marqueur sur la ligne/cellule avec avant / retenu / heures / auteur.
 */
async function logConflits(item: SyncQueueRecord, server: Record<string, unknown>): Promise<void> {
  try {
    const payload = (item.payload ?? {}) as Record<string, unknown>;
    const [entity = ''] = pathSegments(item.url);
    const recordId = String(payload.id ?? server.id ?? '');
    if (!entity || !recordId) return;
    const records = await logConflitDiff({
      entity,
      recordId,
      local: payload,
      server,
      localUpdatedAt: typeof payload.updated_at === 'string' ? payload.updated_at : new Date().toISOString(),
      serverUpdatedAt: typeof server.updated_at === 'string' ? server.updated_at : null,
    });
    if (records.length > 0) {
      await saveConflits(records);
      await pushConflitsToServer(records);
    }
  } catch (err) {
    console.error('[offline] Journalisation du conflit échouée :', err);
  }
}

/**
 * Détecte les écritures locales qui ont depuis été remplacées côté serveur par
 * une machine plus récente (dernier-écrit-gagne « naturel » : la nôtre a bien
 * été appliquée puis écrasée). Journalise un conflit par champ et synchronise
 * le cache local avec la version serveur retenue.
 */
async function reconcileConflicts(): Promise<number> {
  let conflicts = 0;
  try {
    const writes = await db.myWrites.toArray();
    if (writes.length === 0) return 0;

    const byEntity = new Map<string, MyWriteRecord[]>();
    for (const w of writes) {
      const list = byEntity.get(w.entity) ?? [];
      list.push(w);
      byEntity.set(w.entity, list);
    }

    for (const [entity, entityWrites] of byEntity) {
      let serverRecords: Array<Record<string, unknown>> = [];
      try {
        const res = await replayHttp.get<unknown>(`/${entity}`, { headers: authHeaders() });
        const data = res.data;
        if (Array.isArray(data)) serverRecords = data as Array<Record<string, unknown>>;
        else if (data && typeof data === 'object') serverRecords = [data as Record<string, unknown>];
      } catch {
        continue;
      }
      const byId = new Map<string, Record<string, unknown>>();
      for (const rec of serverRecords) {
        if (rec && typeof rec.id === 'string') byId.set(rec.id, rec);
      }
      for (const w of entityWrites) {
        const server = byId.get(w.recordId);
        if (!server || typeof server !== 'object') continue;
        const serverTs = new Date(server.updated_at as string).getTime();
        const mineTs = new Date(w.updatedAt).getTime();
        if (!Number.isFinite(serverTs) || !Number.isFinite(mineTs) || serverTs <= mineTs) continue;
        const records = await logConflitDiff({
          entity,
          recordId: w.recordId,
          local: w.local,
          server,
          localUpdatedAt: w.updatedAt,
          serverUpdatedAt: typeof server.updated_at === 'string' ? server.updated_at : null,
        });
        if (records.length > 0) {
          await saveConflits(records);
          await pushConflitsToServer(records);
        }
        await writeMutationToCache({ url: `/${entity}/${w.recordId}`, method: 'PUT', payload: server });
        await db.myWrites.delete(w.id);
        conflicts += 1;
      }
    }
  } catch (err) {
    console.error('[offline] Détection des conflits échouée :', err);
  }
  return conflicts;
}

async function replayOne(item: SyncQueueRecord): Promise<ReplayOneResult> {
  const methodUpper = (item.method || '').toUpperCase();

  if (methodUpper === 'DELETE') {
    let verdict: DeleteVerdict;
    try {
      verdict = await resolveDelete(item);
    } catch {
      setOnline(false);
      return { done: false, stop: true, error: 'Connexion perdue pendant la synchronisation' };
    }
    if (verdict.action === 'gone') {
      return { done: true, stop: false, skipped: true };
    }
    if (verdict.action === 'server-newer' && verdict.server) {
      await writeMutationToCache({ url: item.url, method: 'PUT', payload: verdict.server });
      await logConflitSuppressionIgnoree(item, verdict.server);
      return { done: true, stop: false, skipped: true };
    }
  }

  const check = await isServerNewer(item);
  if (check.newer && check.server) {
    await writeMutationToCache({ url: item.url, method: item.method, payload: check.server });
    await logConflits(item, check.server);
    const payload = (item.payload ?? {}) as Record<string, unknown>;
    const [entity = ''] = pathSegments(item.url);
    const recordId = String(payload.id ?? check.server.id ?? '');
    if (entity && recordId) {
      await db.myWrites.delete(`${entity}:${recordId}`).catch(() => undefined);
    }
    return { done: true, stop: false, skipped: true };
  }
  try {
    const res = await replayHttp.request({
      method: item.method,
      url: item.url,
      data: item.payload,
      headers: authHeaders(),
    });
    setOnline(true);
    await writeMutationToCache({
      url: item.url,
      method: item.method,
      payload: res.data ?? item.payload,
    });
    return { done: true, stop: false };
  } catch (err) {
    const axiosErr = err as AxiosError;
    if (!axiosErr.response) {
      setOnline(false);
      return { done: false, stop: true, error: 'Connexion perdue pendant la synchronisation' };
    }
    const status = axiosErr.response.status;
    const message = messageOf(err);

    if (status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      return { done: false, stop: true, error: 'Session expirée' };
    }

    if (skipableAsAlreadyApplied(item, status, message)) {
      return { done: true, stop: false };
    }

    // course restreinte : l'enregistrement a été supprimé entre le pré-check
    // et la relecture — l'objectif « supprimé » est atteint
    if (status === 404 && methodUpper === 'DELETE') {
      return { done: true, stop: false, skipped: true };
    }

    await db.syncQueue.update(item.id, { status: 'failed', error: message });
    return { done: false, stop: true, error: message };
  }
}

let replaying = false;

export function isReplaying(): boolean {
  return replaying;
}

export async function replayQueue(): Promise<ReplayResult> {
  if (replaying) return { ok: true, replayed: 0, skipped: 0, conflicts: 0, errors: [] };
  if (!isOnline()) return { ok: false, replayed: 0, skipped: 0, conflicts: 0, errors: ['Hors ligne : synchronisation impossible'] };

  replaying = true;
  notifyReplay(true);
  notifyProgress(0);
  const errors: string[] = [];
  let replayed = 0;
  let skipped = 0;
  let conflicts = 0;

  try {
    const actions = await pendingActions();
    const total = actions.length;

    for (const item of actions) {
      if (!isOnline()) {
        errors.push('Connexion perdue pendant la synchronisation');
        break;
      }

      const result = await replayOne(item);
      if (result.done) {
        await db.syncQueue.delete(item.id);
        replayed += 1;
        if (result.skipped) skipped += 1;
      }
      if (result.stop) {
        if (result.error) errors.push(result.error);
        break;
      }

      notifyProgress(total > 0 ? Math.min(100, Math.round((replayed / total) * 100)) : 100);
    }

    conflicts = await reconcileConflicts();
  } catch (err) {
    console.error('[offline] Relecture de la file échouée :', err);
    errors.push('Échec de la relecture de la file');
  } finally {
    replaying = false;
    notifyReplay(false);
    notifyPending();
    if (errors.length === 0) {
      notifyProgress(100);
    }
  }

  return { ok: errors.length === 0, replayed, skipped, conflicts, errors };
}
