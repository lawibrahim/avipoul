import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SUPERADMIN_ROLE } from './constants.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';

/**
 * Ferme de l'acteur pour une action de ferme.
 * Refuse le superadmin (panneau plateforme uniquement) et tout compte sans ferme.
 */
export function requireFermeId(actor: AuthenticatedUser | undefined | null): string {
  if (!actor || actor.role === SUPERADMIN_ROLE || !actor.ferme_id) {
    throw new ForbiddenException('Action réservée aux comptes rattachés à une ferme');
  }
  return actor.ferme_id;
}

/**
 * Verifie qu'une ligne appartient a la ferme attendue.
 * Repond 404 (jamais les donnees d'une autre ferme, jamais 403 avec contenu).
 */
export function assertFermeOwned<T extends { ferme_id?: string | null }>(
  row: T | null | undefined,
  fermeId: string,
  label: string,
  id: string,
): T {
  if (!row || row.ferme_id !== fermeId) {
    throw new NotFoundException(`${label} #${id} non trouvé`);
  }
  return row;
}
