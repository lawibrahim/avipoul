import api from './api';

export type SupportSection =
  | 'utilisateurs'
  | 'cycles'
  | 'ventes'
  | 'stocks'
  | 'alertes'
  | 'finances';

export const SUPPORT_SECTIONS: { value: SupportSection; label: string }[] = [
  { value: 'utilisateurs', label: 'Utilisateurs' },
  { value: 'cycles', label: 'Cycles' },
  { value: 'ventes', label: 'Ventes' },
  { value: 'stocks', label: 'Stocks' },
  { value: 'alertes', label: 'Alertes' },
  { value: 'finances', label: 'Finances' },
];

export interface Ferme {
  id: string;
  nom: string;
  actif: boolean;
  created_at: string;
  updated_at?: string;
  admins_count?: number;
  utilisateurs_count?: number;
  cycles_count?: number;
}

export interface FermeAdmin {
  id: string;
  nom: string;
  prenom?: string;
  email: string;
  actif?: boolean;
  role?: string;
  created_at?: string;
  ferme_id?: string | null;
}

export interface SuperAdminOverview {
  fermes_total: number;
  fermes_actives: number;
  admins_total: number;
  comptes_actifs: number;
  comptes_inactifs: number;
  dernieres_fermes: Ferme[];
  derniers_admins: FermeAdmin[];
}

export interface SupportAccessPayload {
  motif: string;
  section: SupportSection;
}

export interface SupportAccessResponse {
  ferme?: Pick<Ferme, 'id' | 'nom'>;
  section: SupportSection;
  motif?: string;
  data: unknown;
  total?: number;
}

export interface SupportAuditEntry {
  id: string;
  superadmin_id: string;
  superadmin_nom?: string;
  superadmin_email?: string;
  ferme_id: string;
  ferme_nom?: string;
  action: string;
  motif: string;
  section: string;
  created_at: string;
}

export const superAdminService = {
  getOverview: () =>
    api.get<SuperAdminOverview>('/superadmin/overview').then((r) => r.data),

  getFermes: () =>
    api.get<Ferme[]>('/superadmin/fermes').then((r) => r.data),

  getFerme: (id: string) =>
    api.get<Ferme>(`/superadmin/fermes/${id}`).then((r) => r.data),

  getFermeAdmins: (id: string) =>
    api.get<FermeAdmin[]>(`/superadmin/fermes/${id}/admins`).then((r) => r.data),

  requestSupportAccess: (fermeId: string, payload: SupportAccessPayload) =>
    api
      .post<SupportAccessResponse>(`/superadmin/fermes/${fermeId}/support-access`, payload)
      .then((r) => r.data),

  getSupportAudit: () =>
    api.get<SupportAuditEntry[]>('/superadmin/support/audit').then((r) => r.data),
};
