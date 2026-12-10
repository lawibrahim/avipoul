import { createHmac, timingSafeEqual } from 'node:crypto';

const VERSION_LENGTH = 16;

/**
 * Empreinte non reversible derivee du hash de mot de passe et du secret JWT.
 * Incluse dans le token : si le mot de passe change, le hash change et tous
 * les anciens tokens sont rejetes par JwtStrategy (revocation sans stockage).
 */
export function computePasswordVersion(
  secret: string | undefined,
  passwordHash: string,
): string {
  if (!secret) {
    throw new Error('JWT_SECRET manquant : impossible de signer ou verifier un token');
  }
  return createHmac('sha256', secret).update(passwordHash).digest('hex').slice(0, VERSION_LENGTH);
}

export function passwordVersionMatches(
  tokenVersion: unknown,
  currentVersion: string,
): boolean {
  if (typeof tokenVersion !== 'string' || tokenVersion.length !== currentVersion.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(tokenVersion), Buffer.from(currentVersion));
}
