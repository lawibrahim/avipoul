import type { AnyUserRole } from '../common/constants.js';

/**
 * Utilisateur authentifie attache a la requete par JwtStrategy.
 * `ferme_id` provient toujours de la base, jamais du token client.
 */
export interface AuthenticatedUser {
  id: string;
  nom: string;
  email: string;
  role: AnyUserRole | string;
  ferme_id: string | null;
}
