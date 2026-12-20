/**
 * seed-agent-users.ts - CLI test-only des comptes agents AVIPOUL.
 *
 * Charge `.env.test` s'il existe (local, non commite), sinon `.env`.
 * Refuse de s'executer sans gardes test-only (voir agent_user.seed.ts).
 * N'exige pas JWT_SECRET : le seed ne lance pas l'application.
 *
 * Usage : yarn --cwd backend seed:agent-users
 */

import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { config } from 'dotenv';
import { Sequelize } from 'sequelize-typescript';
import { User } from '../src/auth/user.entity.js';
import { Ferme } from '../src/fermes/ferme.entity.js';
import { assertTestSeedAllowed, seedAgentUsers } from '../src/seed/agent_user.seed.js';

/** Retire toute valeur sensible d'un message avant affichage. */
function sanitize(message: string, secrets: Array<string | undefined>): string {
  let output = message;
  for (const secret of secrets) {
    if (secret) {
      output = output.split(secret).join('***');
    }
  }
  return output.replace(/\/\/[^@/\s]+@/g, '//***@').replace(/[\r\n]+/g, ' ');
}

async function main(): Promise<void> {
  // Base de developpement : .env fournit la configuration locale,
  // .env.test la surcharge (flag test-only, comptes). Aucune valeur affichee.
  config();
  if (existsSync('.env.test')) {
    config({ path: '.env.test', override: true });
  }

  const databaseUrl = process.env.DATABASE_URL;

  // Gardes avant toute connexion : jamais de connexion a une base production.
  assertTestSeedAllowed(process.env);

  if (!databaseUrl) {
    throw new Error('DATABASE_URL requis.');
  }

  const sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    models: [User, Ferme],
    logging: false,
  });

  try {
    await sequelize.authenticate();
    // Les comptes de ferme doivent etre rattaches a une ferme (invariant base).
    const ferme = (await Ferme.findOne()) ?? (await Ferme.create({ nom: 'AVIPOUL', actif: true }));
    await seedAgentUsers({ fermeId: ferme.id });
  } finally {
    await sequelize.close();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'erreur inconnue';
  const sanitized = sanitize(message, [process.env.DATABASE_URL]);
  console.error(`[agent_user.seed] Echec : ${sanitized}`);
  process.exitCode = 1;
});
