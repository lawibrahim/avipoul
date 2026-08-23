import api from './api';
import { generateUUID } from '../utils/uuid';

export interface Vaccination {
  id: string;
  cycle_id: string;
  produit_id: string | null;
  produit: string;
  date_prevue: string;
  date_realisee: string | null;
  quantite_utilisee: number | null;
  rappel: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateVaccinationPayload {
  cycle_id: string;
  produit_id?: string;
  produit: string;
  date_prevue: string;
  date_realisee?: string;
  quantite_utilisee?: number;
  rappel?: boolean;
  notes?: string;
}

export const vaccinationsService = {
  getByCycle: (cycleId: string) =>
    api.get<Vaccination[]>(`/cycles/${cycleId}/vaccinations`).then((r) => r.data),

  create: (data: CreateVaccinationPayload) =>
    api.post<Vaccination>('/vaccinations', { id: generateUUID(), ...data }).then((r) => r.data),

  update: (id: string, data: Partial<CreateVaccinationPayload>) =>
    api.put<Vaccination>(`/vaccinations/${id}`, data).then((r) => r.data),

  remove: (id: string) =>
    api.delete(`/vaccinations/${id}`).then((r) => r.data),
};
