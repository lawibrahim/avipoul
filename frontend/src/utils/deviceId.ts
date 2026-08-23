import { generateUUID } from './uuid';

const DEVICE_ID_KEY = 'avipoul_device_id';

let memoizedId: string | null = null;

export function getDeviceId(): string {
  if (memoizedId) return memoizedId;
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = generateUUID();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    memoizedId = id;
    return id;
  } catch {
    memoizedId = generateUUID();
    return memoizedId;
  }
}
