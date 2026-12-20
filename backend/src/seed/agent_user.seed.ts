/**
 * agent_user.seed.ts - comptes utilisateurs de TEST pour les agents AVIPOUL.
 *
 * TEST-ONLY : ce script ne doit jamais tourner sur une base de production.
 * Gardes obligatoires avant toute lecture/ecriture :
 *   - NODE_ENV !== 'production'
 *   - ALLOW_TEST_SEED === 'true'
 *   - DATABASE_URL definie, NODE_ENV=test ou development, nom de base
 *     ne ressemblant pas a une base de production (pas de base test separee).
 *
 * Il n'est ni importe par main.ts, ni appele par seedSuperAdmin(), ni branche au
 * bootstrap. Les identifiants viennent uniquement de l'environnement ou d'un
 * .env.test local ; aucun mot de passe n'est code en dur, journalise ou retourne.
 */

import bcrypt from 'bcryptjs';
import { BadRequestException } from '@nestjs/common';
import { User } from '../auth/user.entity.js';
import { isUserRole, type UserRole } from '../common/constants.js';

export type AgentName = 'ali' | 'zawadi' | 'hifadhui' | 'bamse' | 'hadji' | 'lawibrahim';

export type SeedOutcome = 'créé' | 'déjà présent' | 'mot de passe réinitialisé' | 'ignoré';

export interface AgentUserSeedResult {
  key: string;
  email: string | null;
  role: UserRole;
  actif: boolean;
  result: SeedOutcome;
}

interface UserRecordLike {
  email: string;
  role: string;
  actif: boolean;
  update(values: Record<string, unknown>): Promise<unknown>;
}

export interface AgentUserModel {
  findOne(options: { where: { email: string } }): Promise<UserRecordLike | null>;
  create(values: Record<string, unknown>): Promise<UserRecordLike>;
}

export interface AgentUserSeedOptions {
  env?: Record<string, string | undefined>;
  userModel?: AgentUserModel;
  /** Ferme de rattachement des comptes de test (obligatoire en base reelle). */
  fermeId?: string | null;
  log?: (line: string) => void;
}

interface AccountDefinition {
  key: string;
  prenom: string;
  nom: string;
  email?: string;
  password?: string;
  role: UserRole;
  actif: boolean;
}

const MIN_TEST_PASSWORD_LENGTH = 12;
const LOG_PREFIX = '[agent_user.seed]';

const E2E_ACCOUNTS: ReadonlyArray<{ key: string; prenom: string; nom: string; role: UserRole; actif: boolean }> = [
  { key: 'E2E_ADMIN', prenom: 'Admin', nom: 'E2E', role: 'admin', actif: true },
  { key: 'E2E_EMPLOYE', prenom: 'Employé', nom: 'E2E', role: 'employe', actif: true },
  { key: 'E2E_COMPTABLE', prenom: 'Comptable', nom: 'E2E', role: 'comptable', actif: true },
  { key: 'E2E_EMPLOYE_2', prenom: 'Employé 2', nom: 'E2E', role: 'employe', actif: true },
  { key: 'E2E_INACTIF', prenom: 'Inactif', nom: 'E2E', role: 'employe', actif: false },
];

const AGENT_ACCOUNTS: ReadonlyArray<{ prefix: string; agent: AgentName; label: string }> = [
  { prefix: 'ALI', agent: 'ali', label: 'Ali' },
  { prefix: 'ZAWADI', agent: 'zawadi', label: 'Zawadi' },
  { prefix: 'HIFADHUI', agent: 'hifadhui', label: 'Hifadhui' },
  { prefix: 'BAMSE', agent: 'bamse', label: 'Bamse' },
  { prefix: 'HADJI', agent: 'hadji', label: 'Hadji' },
  { prefix: 'LAWIBRAHIM', agent: 'lawibrahim', label: 'Lawibrahim' },
];

function isSet(value: string | undefined): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Gardes test-only. Leve une erreur explicite (sans jamais afficher de valeur
 * d'environnement) si l'execution n'est pas clairement hors production.
 *
 * Decision proprietaire (TEST-SEED-001) : AVIPOUL n'a pas de base de test
 * separee, l'application etant en developpement et non en production. La base
 * de developpement (DATABASE_URL) est donc acceptee, mais uniquement si
 * NODE_ENV vaut explicitement test ou development, si ALLOW_TEST_SEED=true,
 * et si le nom de base ne ressemble pas a une base de production.
 */
export function assertTestSeedAllowed(env: Record<string, string | undefined>): void {
  if (env.NODE_ENV === 'production') {
    throw new BadRequestException('Seed de test interdit : NODE_ENV=production.');
  }
  if (env.ALLOW_TEST_SEED !== 'true') {
    throw new BadRequestException('Seed de test interdit : ALLOW_TEST_SEED doit valoir "true".');
  }

  const databaseUrl = env.DATABASE_URL;
  if (!isSet(databaseUrl)) {
    throw new BadRequestException(
      'Base introuvable : definissez DATABASE_URL vers la base de developpement.',
    );
  }
  if (env.NODE_ENV !== 'test' && env.NODE_ENV !== 'development') {
    throw new BadRequestException(
      'Seed de test interdit : NODE_ENV=test ou development requis pour utiliser DATABASE_URL.',
    );
  }

  let databaseName = '';
  try {
    databaseName = new URL(databaseUrl).pathname.replace(/^\/+/, '');
  } catch {
    throw new BadRequestException('DATABASE_URL invalide.');
  }
  if (/prod/i.test(databaseName)) {
    throw new BadRequestException(
      'DATABASE_URL semble pointer vers une base de production ; seed refuse.',
    );
  }
}

function readPair(
  env: Record<string, string | undefined>,
  key: string,
): { email?: string; password?: string } {
  const emailRaw = env[`${key}_EMAIL`];
  const passwordRaw = env[`${key}_PASSWORD`];
  const emailProvided = emailRaw !== undefined;
  const passwordProvided = passwordRaw !== undefined;

  if (emailProvided && !isSet(emailRaw)) {
    throw new BadRequestException(`${LOG_PREFIX} ${key}_EMAIL est vide.`);
  }
  if (passwordProvided && !isSet(passwordRaw)) {
    throw new BadRequestException(`${LOG_PREFIX} ${key}_PASSWORD est vide.`);
  }
  if (emailProvided !== passwordProvided) {
    throw new BadRequestException(
      `${LOG_PREFIX} ${key}_EMAIL et ${key}_PASSWORD doivent etre fournis ensemble.`,
    );
  }
  if (!emailProvided) {
    return {};
  }

  const email = (emailRaw as string).trim();
  const password = passwordRaw as string;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestException(`${LOG_PREFIX} ${key}_EMAIL n'est pas une adresse email valide.`);
  }
  if (!email.toLowerCase().endsWith('.test')) {
    throw new BadRequestException(
      `${LOG_PREFIX} ${key}_EMAIL doit utiliser un domaine .test (compte de test uniquement).`,
    );
  }
  if (password.length < MIN_TEST_PASSWORD_LENGTH) {
    throw new BadRequestException(
      `${LOG_PREFIX} ${key}_PASSWORD trop court : ${MIN_TEST_PASSWORD_LENGTH} caracteres minimum.`,
    );
  }

  return { email, password };
}

function readAgentRole(env: Record<string, string | undefined>, prefix: string): UserRole {
  const raw = env[`${prefix}_ROLE`];
  if (raw === undefined || raw.trim() === '') {
    return 'employe';
  }
  if (!isUserRole(raw.trim())) {
    throw new BadRequestException(
      `${LOG_PREFIX} ${prefix}_ROLE invalide : valeurs autorisees admin, comptable, employe.`,
    );
  }
  return raw.trim() as UserRole;
}

function readAgentActif(env: Record<string, string | undefined>, prefix: string): boolean {
  const raw = env[`${prefix}_ACTIF`];
  if (raw === undefined || raw.trim() === '') {
    return true;
  }
  if (raw.trim() === 'true') {
    return true;
  }
  if (raw.trim() === 'false') {
    return false;
  }
  throw new BadRequestException(`${LOG_PREFIX} ${prefix}_ACTIF invalide : true ou false attendu.`);
}

/** Construit la liste des comptes a partir des variables d'environnement. */
export function buildAccountDefinitions(
  env: Record<string, string | undefined>,
): AccountDefinition[] {
  const accounts: AccountDefinition[] = [];

  for (const account of E2E_ACCOUNTS) {
    const { email, password } = readPair(env, account.key);
    accounts.push({ ...account, email, password });
  }

  for (const agent of AGENT_ACCOUNTS) {
    const { email, password } = readPair(env, agent.prefix);
    accounts.push({
      key: agent.prefix,
      prenom: agent.label,
      nom: 'Test',
      email,
      password,
      role: readAgentRole(env, agent.prefix),
      actif: readAgentActif(env, agent.prefix),
    });
  }

  return accounts;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: string }).name === 'SequelizeUniqueConstraintError'
  );
}

/**
 * Cree ou verifie les comptes test. Idempotent : un compte existant n'est
 * jamais ecrase (sauf reinitialisation explicite du mot de passe, test-only).
 * Ne retourne jamais mot de passe ni hash.
 */
export async function seedAgentUsers(
  options: AgentUserSeedOptions = {},
): Promise<AgentUserSeedResult[]> {
  const env = options.env ?? process.env;
  assertTestSeedAllowed(env);

  const userModel = options.userModel ?? (User as unknown as AgentUserModel);
  const log = options.log ?? ((line: string) => console.log(line));
  const resetPasswords = env.E2E_RESET_PASSWORDS === 'true';
  const accounts = buildAccountDefinitions(env);
  const results: AgentUserSeedResult[] = [];

  for (const account of accounts) {
    if (!account.email || !account.password) {
      results.push({
        key: account.key,
        email: null,
        role: account.role,
        actif: account.actif,
        result: 'ignoré',
      });
      continue;
    }

    const existing = await userModel.findOne({ where: { email: account.email } });
    if (existing) {
      if (!isUserRole(existing.role)) {
        throw new Error(
          `${LOG_PREFIX} Le compte existant « ${account.key} » a un role invalide ; correction manuelle requise.`,
        );
      }
      let result: SeedOutcome = 'déjà présent';
      if (resetPasswords && account.email.toLowerCase().endsWith('.test')) {
        const hash = await bcrypt.hash(account.password, 10);
        await existing.update({ password_hash: hash });
        result = 'mot de passe réinitialisé';
      }
      results.push({
        key: account.key,
        email: account.email,
        role: existing.role,
        actif: existing.actif,
        result,
      });
      continue;
    }

    const passwordHash = await bcrypt.hash(account.password, 10);
    try {
      const created = await userModel.create({
        nom: account.nom,
        prenom: account.prenom,
        email: account.email,
        password_hash: passwordHash,
        role: account.role,
        actif: account.actif,
        ferme_id: options.fermeId ?? null,
      });
      results.push({
        key: account.key,
        email: account.email,
        role: created.role as UserRole,
        actif: created.actif,
        result: 'créé',
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new Error(
          `${LOG_PREFIX} Conflit d'email pour « ${account.key} » : un compte soft-delete existe peut-etre ; restauration manuelle requise.`,
        );
      }
      throw error;
    }
  }

  for (const result of results) {
    log(`${LOG_PREFIX} ${result.key} role=${result.role} actif=${result.actif} ${result.result}`);
  }

  return results;
}
