import { User } from '../auth/user.entity.js';
import bcrypt from 'bcryptjs';

/**
 * Seed du superadmin plateforme (compte sans ferme), cree au demarrage si
 * les variables SUPERADMIN_* sont definies et qu'aucun superadmin n'existe.
 * Jamais accessible par /auth/inscription.
 */
export async function seedSuperAdmin() {
  const email = process.env.SUPERADMIN_EMAIL;
  const password = process.env.SUPERADMIN_PASSWORD;
  const firstName = process.env.SUPERADMIN_FIRST_NAME;
  const lastName = process.env.SUPERADMIN_LAST_NAME;

  if (!email || !password || !firstName || !lastName) {
    return;
  }

  const existing = await User.findOne({ where: { role: 'superadmin' } });

  if (existing) {
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await User.create({
    nom: `${firstName} ${lastName}`,
    email,
    password_hash: passwordHash,
    role: 'superadmin',
    actif: true,
    ferme_id: null,
  });
}
