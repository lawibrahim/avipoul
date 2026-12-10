/**
 * safe-log.ts - assainissement central des donnees journalisees ou renvoyees.
 *
 * Objectif : empecher toute fuite de secret, token, hash, email ou URL signee
 * dans les logs serveur, les traces d'erreur et les messages 4xx/5xx.
 * Fonctions pures, sans dependance, testables.
 */

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|pwd|mot[_-]?de[_-]?passe|token|secret|hash|authorization|auth|jwt|api[_-]?key|apikey|session|cookie|database[_-]?url|admin[_-]?password|email)/i;

/**
 * Clés de métadonnées de log autorisées. Toute autre clé est masquée :
 * un secret arbitraire rangé sous une clé inconnue ne peut pas fuir.
 */
const SAFE_LOG_KEYS = new Set([
  'method',
  'url',
  'status',
  'duration',
  'ip',
  'userId',
  'role',
  'actif',
  'valid',
  'context',
  'service',
]);

const DEFAULT_MAX_LENGTH = 300;

/**
 * Retire ANSI/OSC, caracteres de controle, BOM, CR/LF/TAB et tronque.
 * Empeche l'injection terminal et les messages multi-lignes.
 */
export function sanitizeText(value: unknown, maxLength = DEFAULT_MAX_LENGTH): string {
  let text = typeof value === 'string' ? value : String(value ?? '');
  // Sequences ESC/OSC/CSI puis caracteres de controle restants.
  text = text.replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?/g, '');
  text = text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '');
  text = text.replace(/[\u0000-\u001f\u007f-\u009f\uFEFF\u200B-\u200F\u2028\u2029]/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length > maxLength) {
    text = `${text.slice(0, maxLength)}…`;
  }
  return text;
}

/** Masque les valeurs associees a des cles sensibles, tokens et emails. */
export function scrubSecrets(value: unknown): string {
  let text = typeof value === 'string' ? value : String(value ?? '');
  // userinfo d'URL : //user:secret@hote -> //***@hote
  text = text.replace(/\/\/[^@/\s]+@/g, '//***@');
  // bearer / basic tokens
  text = text.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 ***');
  // cle=valeur ou cle: valeur pour les cles sensibles
  text = text.replace(
    /([A-Za-z0-9_.-]*(?:password|passwd|pwd|mot[_-]?de[_-]?passe|token|secret|hash|authorization|jwt|api[_-]?key|apikey|session|cookie|database[_-]?url|admin[_-]?password)[A-Za-z0-9_.-]*)(\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^\s&,;]+)/gi,
    '$1$2***',
  );
  // emails
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '***@***');
  return text;
}

/** Message court, assaini et sans secret, pret a etre journalise ou renvoye. */
export function safeMessage(value: unknown, maxLength = DEFAULT_MAX_LENGTH): string {
  const scrubbed = scrubSecrets(value);
  const sanitized = sanitizeText(scrubbed, maxLength);
  return sanitized.length > 0 ? sanitized : 'Erreur';
}

/** URL sans query string ni fragment (parametres signes, tokens, emails). */
export function safeUrl(url: unknown): string {
  const raw = typeof url === 'string' ? url : '';
  const withoutQuery = raw.split('?')[0]?.split('#')[0] ?? '';
  return sanitizeText(withoutQuery, 200);
}

/** Trace d'erreur assainie et bornee. */
export function safeTrace(trace: unknown, maxLength = 3000): string | undefined {
  if (trace === undefined || trace === null) {
    return undefined;
  }
  const text = scrubSecrets(trace);
  if (text.trim() === '') {
    return undefined;
  }
  return sanitizeText(text, maxLength);
}

/** Adresse IP partiellement masquee (donnee personnelle). */
export function maskIp(ip: unknown): string | undefined {
  if (typeof ip !== 'string' || ip.trim() === '') {
    return undefined;
  }
  const clean = sanitizeText(ip, 60);
  if (clean.includes(':')) {
    const parts = clean.split(':');
    return `${parts.slice(0, 2).join(':')}:…`;
  }
  const parts = clean.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.…`;
  }
  return '…';
}

/** Assainit un objet de metadonnees de log, cle par cle (allowlist). */
export function scrubRecord(
  meta?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!meta) {
    return undefined;
  }
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!SAFE_LOG_KEYS.has(key) || SENSITIVE_KEY_PATTERN.test(key)) {
      safe[key] = '***';
    } else if (key === 'url') {
      safe[key] = safeUrl(value);
    } else if (key === 'ip') {
      safe[key] = maskIp(value);
    } else if (typeof value === 'string') {
      safe[key] = safeMessage(value);
    } else if (value === null || ['number', 'boolean'].includes(typeof value)) {
      safe[key] = value;
    } else {
      safe[key] = '***';
    }
  }
  return safe;
}

/** Nom de fichier sur pour Content-Disposition (pas de CRLF ni guillemet). */
export function safeFilename(value: unknown, fallback = 'document'): string {
  const text = sanitizeText(value, 120).replace(/[^A-Za-z0-9._-]+/g, '_');
  const trimmed = text.replace(/^_+|_+$/g, '');
  return trimmed.length > 0 ? trimmed : fallback;
}
