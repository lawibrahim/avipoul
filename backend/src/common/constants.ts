import { join } from 'path';

export const BACKEND_DIR = join(process.cwd());
export const LOGS_DIR = join(BACKEND_DIR, 'backups', 'logs');

/** Roles de ferme valides (attribuables a un compte rattache a une ferme). */
export const USER_ROLES = ['admin', 'comptable', 'employe'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Role plateforme : compte sans ferme, reserve au panneau /superadmin. */
export const SUPERADMIN_ROLE = 'superadmin' as const;
export type SuperadminRole = typeof SUPERADMIN_ROLE;

/** Tout role connu du systeme. */
export type AnyUserRole = UserRole | SuperadminRole;

/** Roles qu'un admin de ferme peut attribuer a un compte de sa ferme. */
export const FERME_MANAGED_ROLES = ['employe', 'comptable'] as const;
export type FermeManagedRole = (typeof FERME_MANAGED_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function isFermeManagedRole(value: unknown): value is FermeManagedRole {
  return typeof value === 'string' && (FERME_MANAGED_ROLES as readonly string[]).includes(value);
}

export function isSuperadmin(value: unknown): value is SuperadminRole {
  return value === SUPERADMIN_ROLE;
}

export function isKnownRole(value: unknown): value is AnyUserRole {
  return isUserRole(value) || isSuperadmin(value);
}
