import { db, type CacheRecord, type MyWriteRecord, type ConflitRecord } from './database';

export type CacheTableName =  | 'cycles'
  | 'mortalites'
  | 'mouvementsStock'
  | 'depenses'
  | 'ventes'
  | 'clients'
  | 'parametrages'
  | 'alertes'
  | 'vaccinations'
  | 'produitsVeterinaires';

const PER_CYCLE_SUBRESOURCES = ['mortalites', 'stocks', 'depenses', 'ventes', 'vaccinations'];

export async function upsertMany(table: CacheTableName, rows: CacheRecord[] | null | undefined): Promise<void> {
  if (!rows || rows.length === 0) return;
  try {
    await db.table<CacheRecord, string>(table).bulkPut(rows);
  } catch (err) {
    console.error(`[offline] Écriture cache ${table} échouée :`, err);
  }
}

function orderBy(rows: CacheRecord[], field: string, desc: boolean): CacheRecord[] {
  return [...rows].sort((a, b) => {
    const av = String(a[field] ?? '');
    const bv = String(b[field] ?? '');
    return desc ? bv.localeCompare(av) : av.localeCompare(bv);
  });
}

function asNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function segmentsOf(url: string): string[] {
  const path = (url || '').split('?')[0] ?? '';
  return path.split('/').filter(Boolean);
}

function responseKeyOf(url: string): string {
  return (url || '').split('#')[0] ?? '';
}

const GENERIC_READ = new Set([
  'risques',
  'utilisateurs',
  'notifications',
  'recherche',
  'auth',
]);

export function isCacheableUrl(url: string): boolean {
  const [first = '', second = '', third = ''] = segmentsOf(url);

  if (first === 'cycles') {
    if (!second) return true;
    if (!third) return true;
    if (PER_CYCLE_SUBRESOURCES.includes(third)) return true;
    return third === 'finances' || third === 'verification-cloture';
  }
  if (first === 'ventes') return !second || !third;
  if (first === 'clients') {
    if (!second) return true;
    if (!third) return true;
    return third === 'ventes';
  }
  if (first === 'parametrages') return true;
  if (first === 'alertes') return true;
  if (first === 'vaccinations') return !second || !third;
  if (first === 'produits-veterinaires') return !second || (third !== 'utiliser');
  if (GENERIC_READ.has(first)) return !second || !third;
  if (first === 'remises') return second === 'mode' || second === 'type-client' || second === 'volume';
  if (first === 'validations') return second === 'a-valider';

  return false;
}

export async function storeResponse(url: string, data: unknown): Promise<void> {
  try {
    await db.responses.put({ key: responseKeyOf(url), data, saved_at: Date.now() });
  } catch (err) {
    console.error('[offline] Réponse cache échouée :', err);
  }
}

async function readResponse(url: string): Promise<unknown | null> {
  try {
    const row = await db.responses.get(responseKeyOf(url));
    return row ? row.data : null;
  } catch {
    return null;
  }
}

export async function cacheResponse(url: string, data: unknown): Promise<void> {
  try {
    const [first = '', second = '', third = ''] = segmentsOf(url);
    const obj = (data ?? {}) as Record<string, unknown>;
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    const subRows = Array.isArray(obj.mortalites) ? (obj.mortalites as CacheRecord[]) : rows;

    if (first === 'cycles') {
      if (!second) return upsertMany('cycles', rows);
      if (!third) return upsertMany('cycles', rows);
      if (third === 'mortalites') return upsertMany('mortalites', subRows);
      if (third === 'stocks') return upsertMany('mouvementsStock', rows);
      if (third === 'depenses') return upsertMany('depenses', rows);
      if (third === 'ventes') return upsertMany('ventes', rows);
      if (third === 'vaccinations') return upsertMany('vaccinations', rows);
      if (third === 'finances' || third === 'verification-cloture') return storeResponse(url, data);
      return;
    }

    if (first === 'ventes') return upsertMany('ventes', rows);
    if (first === 'clients') {
      if (third === 'ventes') return storeResponse(url, data);
      return upsertMany('clients', rows);
    }
    if (first === 'parametrages') return upsertMany('parametrages', rows);
    if (first === 'alertes' && !second) return upsertMany('alertes', rows);
    if (first === 'vaccinations') return upsertMany('vaccinations', rows);
    if (first === 'produits-veterinaires') return upsertMany('produitsVeterinaires', rows);

    if (GENERIC_READ.has(first)) return storeResponse(url, data);
    if (first === 'remises') return storeResponse(url, data);
    if (first === 'validations') return storeResponse(url, data);
  } catch (err) {
    console.error('[offline] Mise en cache échouée :', err);
  }
}

export async function getFromCache(url: string): Promise<unknown | null> {
  try {
    return await readFromCache(url);
  } catch (err) {
    console.error('[offline] Lecture cache échouée :', err);
    return null;
  }
}

async function readFromCache(url: string): Promise<unknown | null> {
  const [first = '', second = '', third = ''] = segmentsOf(url);

  if (first === 'cycles') {
    if (!second) {
      return orderBy(await db.cycles.toArray(), 'date_reception', true);
    }
    if (!third) {
      return (await db.cycles.get(second)) || null;
    }
    const cycleId = second;
    const sub = third;

    if (sub === 'mortalites') {
      const rows = await db.mortalites.where('cycle_id').equals(cycleId).toArray();
      const cycle = await db.cycles.get(cycleId);
      const cumulee = rows.reduce((sum, m) => sum + asNumber(m.nombre), 0);
      const initial = cycle ? asNumber(cycle.effectif_initial) : 0;
      const vivant = initial - cumulee;
      const taux = initial > 0 ? Math.round((cumulee / initial) * 10000) / 100 : 0;
      return {
        mortalites: orderBy(rows, 'date', true),
        resume: {
          effectif_initial: initial,
          mortalite_cumulee: cumulee,
          effectif_vivant: vivant,
          taux_mortalite_pct: taux,
        },
      };
    }
    if (sub === 'stocks') {
      return orderBy(await db.mouvementsStock.where('cycle_id').equals(cycleId).toArray(), 'date', true);
    }
    if (sub === 'depenses') {
      return orderBy(await db.depenses.where('cycle_id').equals(cycleId).toArray(), 'date', true);
    }
    if (sub === 'ventes') {
      return orderBy(await db.ventes.where('cycle_id').equals(cycleId).toArray(), 'date', true);
    }
    if (sub === 'vaccinations') {
      return orderBy(await db.vaccinations.where('cycle_id').equals(cycleId).toArray(), 'date_prevue', true);
    }
    if (sub === 'finances' || sub === 'verification-cloture') {
      return readResponse(url);
    }
    return null;
  }

  if (first === 'ventes') {
    if (!second) return orderBy(await db.ventes.toArray(), 'date', true);
    if (!third) return (await db.ventes.get(second)) || null;
  }

  if (first === 'clients') {
    if (!second) return orderBy(await db.clients.toArray(), 'nom', false);
    if (!third) return (await db.clients.get(second)) || null;
    if (third === 'ventes') return readResponse(url);
  }

  if (first === 'parametrages') {
    const all = await db.parametrages.toArray();
    if (!second) return all;
    if (second === 'current') {
      const actif = all.find((p) => p.actif === true);
      const current =
        actif ||
        all.sort((a, b) =>
          String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')),
        )[0];
      return current || null;
    }
  }

  if (first === 'alertes') {
    let rows = await db.alertes.toArray();
    if (second === 'non-resolues') {
      rows = rows.filter((a) => a.resolue !== true);
    }
    return orderBy(rows, 'created_at', true);
  }

  if (first === 'vaccinations') {
    if (second && !third) return (await db.vaccinations.get(second)) || null;
    return orderBy(await db.vaccinations.toArray(), 'date_prevue', true);
  }

  if (first === 'produits-veterinaires') {
    if (second && !third) return (await db.produitsVeterinaires.get(second)) || null;
    return orderBy(await db.produitsVeterinaires.toArray(), 'nom', false);
  }

  if (GENERIC_READ.has(first) || first === 'remises' || first === 'validations') {
    return readResponse(url);
  }

  return null;
}

type AVaiderKind = 'ventes' | 'stocks' | 'mortalites' | 'risques';

/**
 * Met à jour ou retire un élément de la réponse cache /validations/a-valider.
 * - avec `patch` : fusionne le patch dans l'élément correspondant (il reste listé)
 * - sans `patch` : l'élément est retiré de la liste (validation / résolution)
 */
async function patchAVaider(kind: AVaiderKind, id: string, patch?: Record<string, unknown>): Promise<void> {
  const cached = await readResponse('/validations/a-valider');
  if (!cached || typeof cached !== 'object') return;
  const obj = cached as Record<string, unknown>;
  const list = obj[kind];
  if (!Array.isArray(list)) return;
  obj[kind] = list.reduce<Record<string, unknown>[]>((acc, item) => {
    const rec = item as Record<string, unknown>;
    if (String(rec.id) !== String(id)) {
      acc.push(rec);
    } else if (patch) {
      acc.push({ ...rec, ...patch });
    }
    return acc;
  }, []);
  await storeResponse('/validations/a-valider', obj);
}

async function patchRisqueResponses(id: string, patch: Record<string, unknown>): Promise<void> {
  for (const url of ['/risques', '/risques/actifs']) {
    const cached = await readResponse(url);
    if (!Array.isArray(cached)) continue;
    await storeResponse(
      url,
      cached.map((item) => {
        const rec = item as Record<string, unknown>;
        return String(rec.id) === String(id) ? { ...rec, ...patch } : rec;
      }),
    );
  }
}

async function removeFromRisqueResponses(id: string): Promise<void> {
  for (const url of ['/risques', '/risques/actifs']) {
    const cached = await readResponse(url);
    if (!Array.isArray(cached)) continue;
    await storeResponse(
      url,
      cached.filter((item) => String((item as Record<string, unknown>).id) !== String(id)),
    );
  }
}

export async function getLastSyncAt(): Promise<string | null> {
  try {
    const row = await db.meta.get('last_sync_at');
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setLastSyncAt(date: Date = new Date()): Promise<void> {
  try {
    await db.meta.put({ key: 'last_sync_at', value: date.toISOString() });
  } catch {
    // silencieux : la fraîcheur du cache est un bonus, pas un blocage
  }
}

const ENTITY_TABLE: Record<string, CacheTableName | undefined> = {
  cycles: 'cycles',
  mortalites: 'mortalites',
  stocks: 'mouvementsStock',
  depenses: 'depenses',
  ventes: 'ventes',
  clients: 'clients',
  parametrages: 'parametrages',
  alertes: 'alertes',
  vaccinations: 'vaccinations',
  'produits-veterinaires': 'produitsVeterinaires',
};

const CREATE_TABLE: Record<string, CacheTableName | undefined> = {
  cycles: 'cycles',
  mortalites: 'mortalites',
  stocks: 'mouvementsStock',
  depenses: 'depenses',
  ventes: 'ventes',
  clients: 'clients',
  vaccinations: 'vaccinations',
  'produits-veterinaires': 'produitsVeterinaires',
};

export interface MutationInput {
  url: string;
  method: string;
  payload?: unknown;
}

async function updateRecordInCache(
  table: CacheTableName,
  id: string,
  patch: Record<string, unknown>,
): Promise<CacheRecord | null> {
  const existing = await db.table<CacheRecord, string>(table).get(id);
  const merged = { ...(existing ?? {}), ...patch, id };
  await upsertMany(table, [merged]);
  return merged;
}

function cachedUserForCreator(): { id: string; nom: string; prenom?: string } | null {
  try {
    const raw = localStorage.getItem('avipoul_user');
    if (!raw) return null;
    const u = JSON.parse(raw) as { id?: string; nom?: string; prenom?: string };
    return u?.id ? { id: u.id, nom: u.nom || '', prenom: u.prenom } : null;
  } catch {
    return null;
  }
}

/**
 * Mémorise une écriture locale sur un enregistrement (avec son estampille) afin
 * de détecter au prochain sync qu'une autre machine l'a depuis remplacée
 * (dernier-écrit-gagne) et d'afficher le marqueur de conflit correspondant.
 */
async function recordMyWrite(
  entity: string,
  recordId: string,
  updatedAt: string,
  local: Record<string, unknown>,
): Promise<void> {
  try {
    await db.myWrites.put({
      id: `${entity}:${recordId}`,
      entity,
      recordId,
      updatedAt,
      local,
    });
  } catch (err) {
    console.error('[offline] Mémorisation de l’écriture locale échouée :', err);
  }
}

async function localRemisePct(
  client: { type_client?: string } | null | undefined,
  quantite: number,
): Promise<number> {
  try {
    const mode = await readResponse('/remises/mode');
    if (mode === 'type_client') {
      const byType = (await readResponse('/remises/type-client')) as Record<string, number> | null;
      if (client?.type_client && byType) return Number(byType[client.type_client] ?? 0);
      return 0;
    }
    if (mode === 'volume') {
      const volumes = (await readResponse('/remises/volume')) as
        | Array<{ seuil_min: number; seuil_max: number | null; remise_pct: number }>
        | null;
      if (!Array.isArray(volumes)) return 0;
      const applicable = volumes
        .filter((v) => v.seuil_min <= quantite && (v.seuil_max === null || v.seuil_max >= quantite))
        .sort((a, b) => b.seuil_min - a.seuil_min);
      return Number(applicable[0]?.remise_pct ?? 0);
    }
    return 0;
  } catch {
    return 0;
  }
}

async function enrichVenteRecord(record: Record<string, unknown>): Promise<void> {
  const clientId = typeof record.client_id === 'string' ? record.client_id : undefined;
  if (clientId && !record.client) {
    const client = await db.clients.get(clientId).catch(() => undefined);
    if (client) {
      record.client = {
        id: String(client.id),
        nom: typeof client.nom === 'string' ? client.nom : '',
        type_client: typeof client.type_client === 'string' ? client.type_client : '',
      };
    }
  }
  if (record.remise === undefined || record.remise === null) {
    const quantite = asNumber(record.quantite);
    const prix = asNumber(record.prix_unitaire);
    const remisePct = await localRemisePct(record.client as { type_client?: string }, quantite);
    record.remise = Number(((quantite * prix * remisePct) / 100).toFixed(2));
  }
  enrichCreator(record);
}

function enrichCreator(record: Record<string, unknown>): void {
  if (record.creator) return;
  const creator = cachedUserForCreator();
  if (creator) record.creator = creator;
}

/**
 * Applique une écriture locale au cache (lecture locale immédiate après une
 * écriture hors-ligne) et renvoie l'enregistrement tel qu'il existe en cache.
 */
export async function writeMutationToCache(m: MutationInput): Promise<CacheRecord | null> {
  const method = (m.method || '').toUpperCase();
  const [first = '', second = '', third = '', fourth = ''] = segmentsOf(m.url);
  const payload =
    m.payload && typeof m.payload === 'object' ? (m.payload as Record<string, unknown>) : {};
  const payloadId = typeof payload.id === 'string' ? payload.id : undefined;

  try {
    if (method === 'DELETE') {
      const table = ENTITY_TABLE[first];
      if (table && second) await db.table<CacheRecord, string>(table).delete(second);
      if (first === 'risques' && second) {
        await removeFromRisqueResponses(second);
        await patchAVaider('risques', second);
      }
      return null;
    }

    if (method === 'POST' && !second) {
      const table = CREATE_TABLE[first];
      if (table && payloadId) {
        const record = { ...(payload as Record<string, unknown>) };
        if (table === 'cycles') {
          const now = new Date().toISOString();
          record.statut = record.statut ?? 'en_cours';
          record.phase_courante = record.phase_courante ?? 'preparation';
          record.effectif_actuel = record.effectif_actuel ?? record.effectif_initial ?? 0;
          record.mortalite_cumulee = record.mortalite_cumulee ?? 0;
          record.taux_mortalite_pct = record.taux_mortalite_pct ?? 0;
          record.created_at = record.created_at ?? now;
          record.updated_at = record.updated_at ?? now;
          if (!record.cree_par) {
            const creator = cachedUserForCreator();
            if (creator) record.cree_par = { id: creator.id, nom: creator.nom };
          }
        }
        if (table === 'ventes') {
          await enrichVenteRecord(record);
        } else if (table === 'mortalites' || table === 'mouvementsStock' || table === 'depenses' || table === 'produitsVeterinaires') {
          enrichCreator(record);
        }
        await upsertMany(table, [record as CacheRecord]);
        return record as CacheRecord;
      }
      return null;
    }

    if (first === 'cycles' && second && third === 'cloture') {
      if (payload.statut === 'cloture') {
        return updateRecordInCache('cycles', second, payload);
      }
      const today = new Date().toISOString().split('T')[0]!;
      return updateRecordInCache('cycles', second, { statut: 'cloture', date_cloture: today });
    }

    if (first === 'cycles' && second && third === 'phase') {
      if (payload.phase_courante) {
        return updateRecordInCache('cycles', second, payload);
      }
      return updateRecordInCache('cycles', second, { phase_courante: payload.phase });
    }

    if (first === 'parametrages' && second === 'current') {
      const all = await db.parametrages.toArray();
      const actif = all.find((p) => p.actif === true) || all[0];
      if (actif?.id) {
        const merged = await updateRecordInCache('parametrages', actif.id, payload);
        if (merged && typeof payload.updated_at === 'string') {
          await recordMyWrite('parametrages', actif.id, payload.updated_at, payload);
        }
        return merged;
      }
      return null;
    }

    if (first === 'alertes' && second && third === 'resoudre') {
      return updateRecordInCache('alertes', second, { resolue: true });
    }

    if (first === 'validations' && fourth === 'valider') {
      const tableByKind: Record<string, CacheTableName> = {
        vente: 'ventes',
        stock: 'mouvementsStock',
        mortalite: 'mortalites',
      };
      const kindByValider: Record<string, AVaiderKind> = {
        vente: 'ventes',
        stock: 'stocks',
        mortalite: 'mortalites',
      };
      const table = tableByKind[second];
      const now = new Date().toISOString();
      const creator = cachedUserForCreator();
      if (table && third) {
        await updateRecordInCache(table, third, {
          valide_le: now,
          valide_par: creator?.id ?? null,
        });
      }
      const kind = kindByValider[second];
      if (kind && third) await patchAVaider(kind, third);
      return null;
    }

    if (first === 'risques' && second && method === 'PUT') {
      const merged = { ...payload };
      merged.updated_at = merged.updated_at ?? new Date().toISOString();
      await patchRisqueResponses(second, merged);
      if (payload.actif === false) {
        await patchAVaider('risques', second);
      }
      await recordMyWrite('risques', second, String(merged.updated_at), payload);
      return merged as CacheRecord;
    }

    if (first === 'produits-veterinaires' && second && third === 'utiliser' && method === 'POST') {
      const existing = await db.produitsVeterinaires.get(second);
      if (existing) {
        const qty = asNumber(payload.quantite);
        const newStock = asNumber(existing.quantite_stock) - qty;
        const merged = { ...existing, quantite_stock: Math.max(0, newStock), updated_at: new Date().toISOString() };
        await upsertMany('produitsVeterinaires', [merged]);
        return merged;
      }
      return null;
    }

    if (first === 'vaccinations' && second && method === 'PUT' && payload.date_realisee && payload.produit_id && payload.quantite_utilisee) {
      const produit = await db.produitsVeterinaires.get(String(payload.produit_id));
      if (produit) {
        const qty = asNumber(payload.quantite_utilisee);
        const newStock = asNumber(produit.quantite_stock) - qty;
        await upsertMany('produitsVeterinaires', [{ ...produit, quantite_stock: Math.max(0, newStock), updated_at: new Date().toISOString() }]);
      }
    }

    if (second) {
      const table = ENTITY_TABLE[first];
      const targetId = second === 'current' ? payloadId : second;
      if (table && targetId) {
        const merged = await updateRecordInCache(table, targetId, payload);
        if (table === 'ventes' && merged) {
          await enrichVenteRecord(merged);
          await upsertMany(table, [merged]);
          if (payload.statut_paiement === 'paye') {
            await patchAVaider('ventes', targetId, { statut_paiement: 'paye' });
          }
        }
        if (merged && typeof payload.updated_at === 'string') {
          await recordMyWrite(first, targetId, payload.updated_at, payload);
        }
        return merged;
      }
    }
  } catch (err) {
    console.error('[offline] Mise à jour du cache local échouée :', err);
  }

  return null;
}

const TABLE_ENTITY: Record<CacheTableName, string> = {
  cycles: 'cycles',
  mortalites: 'mortalites',
  mouvementsStock: 'stocks',
  depenses: 'depenses',
  ventes: 'ventes',
  clients: 'clients',
  parametrages: 'parametrages',
  alertes: 'alertes',
  vaccinations: 'vaccinations',
  produitsVeterinaires: 'produits-veterinaires',
};

/**
 * Réconcilie le cache avec l'état du serveur : supprime les lignes locales qui
 * n'existent plus côté serveur (suppressions faites sur un autre appareil) sans
 * toucher aux écritures locales encore en attente de synchronisation.
 * Nettoie aussi les myWrites / conflits orphelins liés à ces lignes.
 */
export async function reconcileCache(serverIdsByTable: Map<CacheTableName, string[]>): Promise<void> {
  try {
    const pending = await db.syncQueue
      .where('status')
      .anyOf('pending', 'failed')
      .toArray();
    const pendingIds = new Set<string>();
    for (const item of pending) {
      const payload = (item.payload ?? {}) as Record<string, unknown>;
      if (payload && typeof payload.id === 'string') pendingIds.add(payload.id);
    }

    for (const [table, serverIds] of serverIdsByTable) {
      if (serverIds.length === 0) continue;
      const serverSet = new Set(serverIds);
      const entity = TABLE_ENTITY[table];

      const localRows = await db.table<CacheRecord, string>(table).toArray();
      const stale = localRows.filter(
        (row) => !serverSet.has(String(row.id)) && !pendingIds.has(String(row.id)),
      );
      if (stale.length === 0) continue;

      const staleIds = new Set(stale.map((row) => String(row.id)));
      await db.table<CacheRecord, string>(table).bulkDelete([...staleIds]);

      const orphanWrites: MyWriteRecord[] = (await db.myWrites.toArray()).filter(
        (w) => w.entity === entity && staleIds.has(w.recordId),
      );
      if (orphanWrites.length > 0) {
        await db.myWrites.bulkDelete(orphanWrites.map((w) => w.id));
      }

      const orphanConflits: ConflitRecord[] = (await db.conflits.toArray()).filter(
        (c) => c.entity === entity && staleIds.has(c.recordId),
      );
      if (orphanConflits.length > 0) {
        await db.conflits.bulkDelete(orphanConflits.map((c) => c.id));
      }
    }
  } catch (err) {
    console.error('[offline] Réconciliation du cache échouée :', err);
  }
}
