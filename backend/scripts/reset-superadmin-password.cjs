require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

(async () => {
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!password) throw new Error('SUPERADMIN_PASSWORD absent de backend/.env');

  const hash = await bcrypt.hash(password, 10);
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const result = await client.query(
    `UPDATE users
        SET password_hash = $1, updated_at = now()
      WHERE email = 'superadmin@avipoul.com'
        AND role = 'superadmin'`,
    [hash],
  );

  console.log('Lignes mises à jour : ' + result.rowCount);
  await client.end();
})().catch((error) => {
  console.error('Échec : ' + error.message);
  process.exit(1);
})