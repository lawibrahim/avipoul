import Dexie, { type Table } from 'dexie';

export interface CacheRecord {
  id: string;
  updated_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface SyncQueueRecord {
  id: string;
  entity: string;
  operation: 'create' | 'update' | 'delete';
  url: string;
  method: string;
  payload?: unknown;
  created_at: number;
  status: 'pending' | 'done' | 'failed';
  error?: string;
}

export interface MetaRecord {
  key: string;
  value: string;
}

export interface ResponseRecord {
  key: string;
  data: unknown;
  saved_at: number;
}

export interface ConflitRecord {
  id: string;
  entity: string;
  recordId: string;
  field: string;
  localValue?: unknown;
  serverValue?: unknown;
  localUpdatedAt?: string | null;
  serverUpdatedAt?: string | null;
  localUserName?: string | null;
  localUserId?: string | null;
  serverUserName?: string | null;
  serverUserId?: string | null;
  createdAt: number;
}

export interface MyWriteRecord {
  id: string;
  entity: string;
  recordId: string;
  updatedAt: string;
  local: Record<string, unknown>;
}

class AvipoulDatabase extends Dexie {
  cycles!: Table<CacheRecord, string>;
  mortalites!: Table<CacheRecord, string>;
  mouvementsStock!: Table<CacheRecord, string>;
  depenses!: Table<CacheRecord, string>;
  ventes!: Table<CacheRecord, string>;
  clients!: Table<CacheRecord, string>;
  parametrages!: Table<CacheRecord, string>;
  alertes!: Table<CacheRecord, string>;
  vaccinations!: Table<CacheRecord, string>;
  produitsVeterinaires!: Table<CacheRecord, string>;
  syncQueue!: Table<SyncQueueRecord, string>;
  meta!: Table<MetaRecord, string>;
  responses!: Table<ResponseRecord, string>;
  conflits!: Table<ConflitRecord, string>;
  myWrites!: Table<MyWriteRecord, string>;

  constructor() {
    super('avipoul');
    this.version(1).stores({
      cycles: 'id, updated_at',
      mortalites: 'id, cycle_id, updated_at',
      mouvementsStock: 'id, cycle_id, updated_at',
      depenses: 'id, cycle_id, updated_at',
      ventes: 'id, cycle_id, updated_at',
      clients: 'id, updated_at',
      parametrages: 'id, updated_at',
      alertes: 'id, updated_at',
      vaccinations: 'id, cycle_id, updated_at',
      syncQueue: 'id, created_at, status',
      meta: 'key',
    });
    this.version(2).stores({
      responses: 'key, saved_at',
    });
    this.version(3).stores({
      conflits: 'id, entity, recordId, createdAt',
    });
    this.version(4).stores({
      myWrites: 'id',
    });
    this.version(5).stores({
      produitsVeterinaires: 'id, cycle_id, updated_at',
    });
  }
}

export const db = new AvipoulDatabase();

let availabilityPromise: Promise<boolean> | null = null;
let cacheAvailable = true;

export async function ensureDbOpen(): Promise<boolean> {
  if (!availabilityPromise) {
    availabilityPromise = db
      .open()
      .then(() => {
        cacheAvailable = true;
        return true;
      })
      .catch((err: unknown) => {
        cacheAvailable = false;
        availabilityPromise = null;
        console.error('[offline] IndexedDB/Dexie indisponible, mode cache désactivé :', err);
        return false;
      });
  }
  return availabilityPromise;
}

export function isCacheAvailable(): boolean {
  return cacheAvailable;
}
