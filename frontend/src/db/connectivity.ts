type Listener = (online: boolean) => void;

let online = typeof navigator !== 'undefined' ? navigator.onLine : true;
const listeners = new Set<Listener>();

export function isOnline(): boolean {
  return online;
}

export function setOnline(next: boolean): void {
  if (online === next) return;
  online = next;
  listeners.forEach((fn) => fn(online));
}

export function onConnectivityChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
