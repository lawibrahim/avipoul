/**
 * http-security.ts - configuration HTTP de securite (CORS, CSP, headers).
 *
 * Fonctions pures et testables, sans dependance Nest.
 * - CORS : liste d'origines explicites, `*` interdit car credentials actifs.
 * - CSP : script strict (ni unsafe-inline ni unsafe-eval) ; style inline conserve
 *   car Emotion/Chakra et les modeles PDF injectent des styles.
 * - connect-src derive de l'environnement, localhost uniquement hors production.
 */

const DEFAULT_DEV_ORIGIN = 'http://localhost:5173';

/** Parse `CORS_ORIGINS` (liste separee par des virgules), rejette `*`. */
export function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw || raw.trim() === '') {
    return [DEFAULT_DEV_ORIGIN];
  }

  const origins = new Set<string>();
  for (const entry of raw.split(',')) {
    const value = entry.trim();
    if (value === '') {
      continue;
    }
    if (value === '*') {
      throw new Error(
        "CORS_ORIGINS ne peut pas valoir '*' : credentials actifs, listez les origines explicitement.",
      );
    }
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error('CORS_ORIGINS contient une origine invalide.');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('CORS_ORIGINS accepte uniquement des origines http(s).');
    }
    origins.add(url.origin);
  }

  if (origins.size === 0) {
    throw new Error('CORS_ORIGINS ne contient aucune origine exploitable.');
  }
  return [...origins];
}

/** connect-src : origines CORS + service PDF + localhost en developpement seulement. */
export function buildConnectSrc(
  origins: string[],
  pdfServiceUrl: string | undefined,
  nodeEnv: string | undefined,
): string {
  const sources = new Set<string>(["'self'", ...origins]);
  if (pdfServiceUrl) {
    try {
      sources.add(new URL(pdfServiceUrl).origin);
    } catch {
      // URL invalide : ignoree ici, la garde reste cote appels externes.
    }
  }
  if (nodeEnv !== 'production') {
    sources.add('http://localhost:4000');
    sources.add('http://localhost:8000');
  }
  return [...sources].join(' ');
}

/** Contenu CSP backend (le CSP Tauri est du ressort du frontend). */
export function buildCspContent(connectSrc: string): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Emotion/Chakra et les modeles PDF injectent des styles inline :
    // unsafe-inline reste limite a style-src, jamais aux scripts.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** En-tetes de securite appliques a toutes les reponses du backend. */
export function buildSecurityHeaders(options: {
  csp: string;
  production: boolean;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': options.csp,
    // API de donnees sensibles : aucune reponse ne doit etre mise en cache.
    'Cache-Control': 'no-store',
  };
  if (options.production) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}
