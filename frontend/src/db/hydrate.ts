import api from '../services/api';
import { upsertMany, storeResponse, setLastSyncAt, reconcileCache, type CacheTableName } from './cache';
import type { CacheRecord } from './database';
import { ensureDbOpen } from './database';
import { refreshConflitsFromServer } from './syncQueue';

const PARALLEL = 3;

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const { data } = await api.get<T>(url);
    return data ?? null;
  } catch {
    return null;
  }
}

async function mapWithPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item === undefined) continue;
      results[index] = await fn(item);
    }
  }

  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

export interface HydrationResult {
  ok: boolean;
  tables: number;
  cycles: number;
  responses: number;
  errors: string[];
}

export async function hydrateCache(role?: string): Promise<HydrationResult> {
  const errors: string[] = [];

  try {
    if (!(await ensureDbOpen())) {
      return { ok: false, tables: 0, cycles: 0, responses: 0, errors: ['IndexedDB indisponible'] };
    }

    const cycles = (await fetchJson<CacheRecord[]>('/cycles')) || [];
    const clients = (await fetchJson<CacheRecord[]>('/clients')) || [];

    const requests: Array<{ table: CacheTableName; url: string }> = [
      { table: 'cycles', url: '/cycles' },
      { table: 'ventes', url: '/ventes' },
      { table: 'clients', url: '/clients' },
      { table: 'parametrages', url: '/parametrages' },
      { table: 'alertes', url: '/alertes' },
      { table: 'produitsVeterinaires', url: '/produits-veterinaires' },
    ];

    const genericUrls: string[] = [
      '/risques',
      '/risques/actifs',
      '/notifications',
      '/auth/profil',
    ];

    if (role === 'admin' || role === 'comptable') {
      genericUrls.push('/remises/mode', '/remises/type-client', '/remises/volume');
    }
    if (role === 'admin') {
      genericUrls.push('/utilisateurs');
    }
    if (role === 'admin' || role === 'comptable') {
      genericUrls.push('/validations/a-valider');
    }

    cycles.forEach((cycle) => {
      const id = cycle?.id;
      if (!id) return;
      requests.push(
        { table: 'mortalites', url: `/cycles/${id}/mortalites` },
        { table: 'mouvementsStock', url: `/cycles/${id}/stocks` },
        { table: 'depenses', url: `/cycles/${id}/depenses` },
        { table: 'ventes', url: `/cycles/${id}/ventes` },
        { table: 'vaccinations', url: `/cycles/${id}/vaccinations` },
      );
      genericUrls.push(`/cycles/${id}/finances`);
      if (role === 'admin') genericUrls.push(`/cycles/${id}/verification-cloture`);
    });

    clients.forEach((client) => {
      const id = client?.id;
      if (!id) return;
      genericUrls.push(`/clients/${id}/ventes`);
    });

    const serverIdsByTable = new Map<CacheTableName, string[]>();
    const tableFailed = new Set<CacheTableName>();

    const collect = (table: CacheTableName, rows: CacheRecord[] | null | undefined) => {
      if (!rows || rows.length === 0) return;
      const ids = serverIdsByTable.get(table) ?? [];
      for (const row of rows) {
        if (row && typeof row.id === 'string') ids.push(row.id);
      }
      serverIdsByTable.set(table, ids);
    };

    await mapWithPool(requests, PARALLEL, async (req) => {
      if (req.table === 'mortalites') {
        const data = await fetchJson<{ mortalites?: CacheRecord[] }>(req.url);
        if (!data) {
          errors.push(req.url);
          tableFailed.add(req.table);
          return;
        }
        await upsertMany(req.table, data.mortalites);
        collect(req.table, data.mortalites);
        return;
      }

      const data = await fetchJson<CacheRecord[]>(req.url);
      if (!data) {
        errors.push(req.url);
        tableFailed.add(req.table);
        return;
      }
      const rows = Array.isArray(data) ? data : [data];
      await upsertMany(req.table, rows);
      collect(req.table, rows);
    });

    await mapWithPool(genericUrls, PARALLEL, async (url) => {
      const data = await fetchJson<unknown>(url);
      if (!data) {
        errors.push(url);
        return;
      }
      await storeResponse(url, data);
    });

    await setLastSyncAt();
    await refreshConflitsFromServer();

    const reconcileMap = new Map<CacheTableName, string[]>();
    for (const [table, ids] of serverIdsByTable) {
      if (!tableFailed.has(table) && ids.length > 0) reconcileMap.set(table, ids);
    }
    await reconcileCache(reconcileMap);

    return {
      ok: errors.length === 0,
      tables: Object.keys(
        requests.reduce<Record<string, boolean>>((acc, r) => {
          acc[r.table] = true;
          return acc;
        }, {}),
      ).length,
      cycles: cycles.length,
      responses: genericUrls.length,
      errors,
    };
  } catch (err) {
    console.error('[offline] Hydratation échouée :', err);
    return { ok: false, tables: 0, cycles: 0, responses: 0, errors: ['hydratation échouée'] };
  }
}
