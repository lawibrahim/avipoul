import api from './api';
import { getDeviceId } from '../utils/deviceId';

export interface AppareilEnRetard {
  user_id: string;
  nom: string;
  prenom: string;
  device_id: string;
  last_sync_at: string | null;
  last_seen_at: string;
}

export async function sendHeartbeat(pending: number): Promise<void> {
  try {
    await api.post('/sync/heartbeat', {
      deviceId: getDeviceId(),
      pending: Math.max(0, Math.floor(Number(pending) || 0)),
    });
  } catch {
    // silencieux : l'appareil sera enregistré au prochain battement réussi
  }
}
