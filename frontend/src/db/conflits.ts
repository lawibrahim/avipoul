import { db, type ConflitRecord } from './database';
import { generateUUID } from '../utils/uuid';

export type { ConflitRecord };

type ConflitsListener = (count: number) => void;

const listeners = new Set<ConflitsListener>();

export function onConflitsChange(fn: ConflitsListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notify(): void {
  getConflitCount()
    .then((count) => listeners.forEach((fn) => fn(count)))
    .catch(() => undefined);
}

export interface ConflitInput {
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
}

export async function addConflit(input: ConflitInput): Promise<void> {
  try {
    await db.conflits.add({ ...input, id: generateUUID(), createdAt: Date.now() });
    notify();
  } catch (err) {
    console.error('[offline] Journalisation du conflit échouée :', err);
  }
}

export function conflitDedupKey(
  r: Pick<ConflitRecord, 'entity' | 'recordId' | 'field' | 'localValue' | 'serverValue'>,
): string {
  return [
    r.entity,
    r.recordId,
    r.field,
    JSON.stringify(r.localValue ?? null),
    JSON.stringify(r.serverValue ?? null),
  ].join('::');
}

export async function saveConflits(records: ConflitRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    await db.conflits.bulkPut(records);
    notify();
  } catch (err) {
    console.error('[offline] Sauvegarde des conflits échouée :', err);
  }
}

export async function getConflits(entity: string, recordId?: string): Promise<ConflitRecord[]> {
  try {
    const rows = await db.conflits.where('entity').equals(entity).toArray();
    return recordId ? rows.filter((c) => c.recordId === recordId) : rows;
  } catch {
    return [];
  }
}

export async function getConflitCount(): Promise<number> {
  try {
    return await db.conflits.count();
  } catch {
    return 0;
  }
}

export async function removeConflit(id: string): Promise<void> {
  try {
    await db.conflits.delete(id);
    notify();
  } catch (err) {
    console.error('[offline] Suppression du conflit échouée :', err);
  }
}

export async function clearConflits(): Promise<void> {
  try {
    await db.conflits.clear();
    notify();
  } catch (err) {
    console.error('[offline] Purge des conflits échouée :', err);
  }
}
