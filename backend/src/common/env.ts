/**
 * Validation des variables d'environnement critiques au demarrage.
 * Fail-fast explicite : jamais de valeur par defaut silencieuse pour un secret.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `${name} est requis mais absent ou vide. Configurez-le dans backend/.env avant de demarrer.`,
    );
  }
  return value;
}
