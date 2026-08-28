import api from './api';

export interface ProduitVeterinaire {
  id: string;
  nom: string;
  type_produit: 'vaccin' | 'antibiotique' | 'vitamine' | 'autre';
  quantite_stock: number;
  unite: string;
  seuil_alerte: number;
  prix_unitaire: number;
  date_peremption: string | null;
  fournisseur: string;
  cycle_id: string | null;
  cycle?: { id: string; numero_cycle: number };
  cycle_achat_id: string | null;
  cycle_achat?: { id: string; numero_cycle: number } | null;
  created_by: string | null;
  creator?: { id: string; nom: string; prenom: string };
  created_at: string;
  updated_at: string;
}

export interface CreateProduitPayload {
  nom: string;
  type_produit: string;
  quantite_stock: number;
  unite: string;
  seuil_alerte: number;
  prix_unitaire: number;
  date_peremption?: string;
  fournisseur?: string;
  cycle_id?: string;
}

export const produitsService = {
  getAll: (cycleId?: string) => {
    const params = cycleId ? { cycle_id: cycleId } : {};
    return api.get<ProduitVeterinaire[]>('/produits-veterinaires', { params }).then((r) => r.data);
  },

  getById: (id: string) =>
    api.get<ProduitVeterinaire>(`/produits-veterinaires/${id}`).then((r) => r.data),

  create: (data: CreateProduitPayload) =>
    api.post<ProduitVeterinaire>('/produits-veterinaires', data).then((r) => r.data),

  update: (id: string, data: Partial<CreateProduitPayload>) =>
    api.put<ProduitVeterinaire>(`/produits-veterinaires/${id}`, data).then((r) => r.data),

  utiliserStock: (id: string, quantite: number) =>
    api.post<ProduitVeterinaire>(`/produits-veterinaires/${id}/utiliser`, { quantite }).then((r) => r.data),

  remove: (id: string) =>
    api.delete(`/produits-veterinaires/${id}`).then((r) => r.data),
};
