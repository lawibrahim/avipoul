/**
 * link-ferme-admin.ts - rattache un compte existant a une ferme comme admin.
 *
 * Usage :
 *   yarn --cwd backend link:ferme-admin --email <email> --ferme <nom-ou-id> --dry-run
 *   yarn --cwd backend link:ferme-admin --email <email> --ferme <nom-ou-id>
 *   yarn --cwd backend link:ferme-admin --email <email> --ferme <nom> --create-ferme
 *
 * Comportement :
 *   - utilise la connexion PostgreSQL de l'environnement (DATABASE_URL, .env) ;
 *   - retrouve l'utilisateur par email, echoue s'il est absent ;
 *   - retrouve la ferme par id ou nom, echoue si elle est absente ;
 *   - `--create-ferme` cree la ferme si elle n'existe pas ;
 *   - refuse tout utilisateur deja superadmin ;
 *   - pose ferme_id et role = admin sans changer email ni mot de passe ;
 *   - `--dry-run` affiche le plan sans ecrire ;
 *   - idempotent : un compte deja rattache n'est pas modifie ;
 *   - n'affiche jamais mot de passe, hash ou token.
 */

import 'reflect-metadata';
import { config } from 'dotenv';
import { Sequelize } from 'sequelize-typescript';
import { User } from '../src/auth/user.entity.js';
import { Ferme } from '../src/fermes/ferme.entity.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CliArgs {
  email?: string;
  ferme?: string;
  createFerme: boolean;
  dryRun: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const valueOf = (name: string): string | undefined => {
    const index = argv.indexOf(name);
    if (index < 0) return undefined;
    const value = argv[index + 1];
    return value && !value.startsWith('--') ? value : undefined;
  };
  return {
    email: valueOf('--email'),
    ferme: valueOf('--ferme'),
    createFerme: argv.includes('--create-ferme'),
    dryRun: argv.includes('--dry-run'),
  };
}

async function main(): Promise<void> {
  config();
  const args = parseArgs(process.argv.slice(2));

  if (!args.email || !args.ferme) {
    console.error(
      'Usage : yarn --cwd backend link:ferme-admin --email <email> --ferme <nom-ou-id> [--create-ferme] [--dry-run]',
    );
    process.exitCode = 1;
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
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

    const user = await User.findOne({ where: { email: args.email } });
    if (!user) {
      throw new Error("Aucun utilisateur ne correspond a cet email.");
    }
    if (user.role === 'superadmin') {
      throw new Error('Refus : un superadmin ne peut pas etre rattache a une ferme.');
    }

    let ferme: Ferme | null;
    if (UUID_RE.test(args.ferme)) {
      ferme = await Ferme.findByPk(args.ferme);
    } else {
      const matches = await Ferme.findAll({ where: { nom: args.ferme } });
      if (matches.length > 1) {
        throw new Error('Plusieurs fermes portent ce nom : relancer avec son id.');
      }
      ferme = matches[0] ?? null;
    }

    if (!ferme) {
      if (!args.createFerme) {
        throw new Error('Ferme introuvable. Utiliser --create-ferme pour la creer.');
      }
      if (UUID_RE.test(args.ferme)) {
        throw new Error('--create-ferme exige un nom de ferme, pas un id.');
      }
      if (args.dryRun) {
        console.log(`[dry-run] Ferme « ${args.ferme} » a creer.`);
        console.log('[dry-run] Aucune ecriture effectuee.');
        return;
      }
      ferme = await Ferme.create({ nom: args.ferme, actif: true });
    }

    console.log(`Compte      : ${args.email}`);
    console.log(`Ferme       : ${ferme.nom} (${ferme.id})`);
    console.log(`Role        : ${user.role} -> admin`);
    console.log(`Rattachement: ${user.ferme_id ?? 'aucun'} -> ${ferme.id}`);

    if (user.ferme_id === ferme.id && user.role === 'admin') {
      console.log('Deja rattache : aucune modification.');
      return;
    }

    if (args.dryRun) {
      console.log('[dry-run] Aucune ecriture effectuee.');
      return;
    }

    await user.update({ ferme_id: ferme.id, role: 'admin' });
    console.log('Rattachement effectue.');
  } finally {
    await sequelize.close();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'erreur inconnue';
  const sanitized = message
    .split(process.env.DATABASE_URL ?? '\u0000')
    .join('***')
    .replace(/\/\/[^@/\s]+@/g, '//***@')
    .replace(/[\r\n]+/g, ' ');
  console.error(`[link-ferme-admin] Echec : ${sanitized}`);
  process.exitCode = 1;
});
