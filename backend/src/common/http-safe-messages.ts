/**
 * http-safe-messages.ts - messages HTTP autorises a etre renvoyes au client.
 *
 * MOYENNE-S4 : un message 4xx n'est renvoye que s'il fait partie de cette
 * allowlist de litteraux emis par le code applicatif. Toute autre exception
 * (dependance, message construit, tableau de validation) recoit un message
 * generique par statut et un errorCode stable. Aucun message brut, tableau,
 * stack ni corps d'erreur externe n'est reflechi.
 *
 * La liste est derivee des `throw new *Exception('...')` litteraux du backend.
 * Le drift est detecte par verify-remediation.ts.
 */

export const SAFE_4XX_MESSAGES: ReadonlySet<string> = new Set([
  "Accès interdit",
  "Base introuvable : definissez DATABASE_URL vers la base de developpement.",
  "Ce cycle est déjà clôturé",
  "Compte désactivé",
  "Cycle cible introuvable",
  "Cycle source introuvable",
  "DATABASE_URL invalide.",
  "DATABASE_URL semble pointer vers une base de production ; seed refuse.",
  "Email et mot de passe requis",
  "Email ou mot de passe incorrect",
  "Impossible de changer la phase d'un cycle clôturé",
  "Impossible de modifier un cycle clôturé (seuls les poids du lot peuvent être corrigés)",
  "L'email ne peut pas être vide",
  "L'employé ne peut enregistrer que des ventes payées comptant",
  "Le cycle source et le cycle cible doivent être différents",
  "Le nom ne peut pas être vide",
  "Mot de passe actuel incorrect",
  "Produit vétérinaire introuvable",
  "Quantité de transfert invalide",
  "Rôle invalide",
  "Seed de test interdit : ALLOW_TEST_SEED doit valoir \"true\".",
  "Seed de test interdit : NODE_ENV=production.",
  "Seed de test interdit : NODE_ENV=test ou development requis pour utiliser DATABASE_URL.",
  "Session expirée, veuillez vous reconnecter",
  "Tous les champs obligatoires doivent être remplis",
  "Un client est obligatoire pour crǸer une vente",
  "Un compte avec cet email existe déjà",
  "Utilisateur non trouvé",
  "Utilisateur non trouvé ou inactif",
  "Vous n'avez pas les droits suffisants pour accéder à cette ressource",
  "produit_id est requis pour le transfert d’un vaccin",
]);

const GENERIC_BY_STATUS: Readonly<Record<number, string>> = {
  400: 'Requête invalide',
  401: 'Authentification requise',
  403: 'Accès interdit',
  404: 'Ressource introuvable',
  409: 'Conflit de données',
  413: 'Contenu trop volumineux',
  429: 'Trop de requêtes, réessayez plus tard',
};

const ERROR_CODE_BY_STATUS: Readonly<Record<number, string>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
};

export interface SafeHttpError {
  message: string;
  errorCode: string;
}

/**
 * Message client sur pour une exception HTTP :
 * - 5xx : message generique, errorCode `INTERNAL_ERROR` ;
 * - 4xx : message litteral allowliste uniquement, sinon generique par statut ;
 * - tout autre contenu (tableau de validation, template, dependance) est ignore.
 */
export function safeHttpError(status: number, response: unknown): SafeHttpError {
  if (status >= 500) {
    return { message: 'Erreur interne du serveur', errorCode: 'INTERNAL_ERROR' };
  }

  const errorCode = ERROR_CODE_BY_STATUS[status] ?? `HTTP_${status}`;
  const raw =
    typeof response === 'string'
      ? response
      : response && typeof response === 'object' && 'message' in response
        ? (response as { message?: unknown }).message
        : undefined;

  if (typeof raw === 'string' && SAFE_4XX_MESSAGES.has(raw)) {
    return { message: raw, errorCode };
  }

  return { message: GENERIC_BY_STATUS[status] ?? 'Requête invalide', errorCode };
}
