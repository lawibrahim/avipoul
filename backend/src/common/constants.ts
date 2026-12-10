import { join } from 'path';

export const BACKEND_DIR = join(process.cwd());
export const LOGS_DIR = join(BACKEND_DIR, 'backups', 'logs');

/** Roles applicatifs valides (source unique cote backend). */
export const USER_ROLES = ['admin', 'comptable', 'employe'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Role attribue a toute inscription publique. */
export const DEFAULT_PUBLIC_ROLE: UserRole = 'employe';

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}
