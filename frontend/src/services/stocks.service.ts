import api from './api';
import { generateUUID } from '../utils/uuid';

export const SOUS_TYPES: Record<string, { value: string; label: string }[]> = {
  aliment: [
    { value: 'demarrage', label: 'Démarrage' },
    { value: 'croissance', label: 'Croissance' },
    { value: 'finition', label: 'Finition' },
    { value: 'ponte', label: 'Ponte' },
  ],
  litiere: [
    { value: 'copeaux_bois', label: 'Copeaux de bois' },
    { value: 'paille', label: 'Paille' },
    { value: 'cosse_riz', label: 'Cosse de riz' },
  ],
};

export const SOUS_TYPE_LABELS: Record<string, string> = Object.values(SOUS_TYPES)
  .flat()
  .reduce((acc, st) => ({ ...acc, [st.value]: st.label }), {} as Record<string, string>);

export const MOTIF_LABELS: Record<string, string> = {
  transfert_cycle: 'Transfert cycle précédent',
  peremption: 'Péremption',
};

export interface Stock {
  id: string;
  cycleId: string;
  type_stock: 'aliment' | 'litiere';
  sous_type: string | null;
  sens: 'entree' | 'sortie';
  quantite: number;
  cout: number;
  date: string;
  fournisseur: string;
  motif: string | null;
  created_at: string;
  creator?: { id: string; nom: string; prenom: string };
}

export interface CreateStockPayload {
  id?: string;
  type_stock: 'aliment' | 'litiere';
  sous_type?: string;
  sens: 'entree' | 'sortie';
  quantite: number;
  cout: number;
  date: string;
  fournisseur: string;
  motif?: string;
}

export const stocksService = {
  getByCycle: (cycleId: string) =>
    api.get<Stock[]>(`/cycles/${cycleId}/stocks`).then((r) => r.data),

  create: (cycleId: string, data: CreateStockPayload) =>
    api.post<Stock>(`/stocks`, { id: generateUUID(), ...data, cycle_id: cycleId }).then((r) => r.data),

  remove: (id: string) =>
    api.delete(`/stocks/${id}`).then((r) => r.data),
};
