require('dotenv').config();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../server/db');

const users = [
  { name: 'Lauren Holbrough', email: 'lauren@hlxlifesciences.com', tempPassword: process.env.LAUREN_TEMP_PASSWORD || 'Hlx-Talent-2026!' },
  { name: 'Nima', email: 'nima@hlxlifesciences.com', tempPassword: process.env.NIMA_TEMP_PASSWORD || 'Hlx-Manager-2026!' },
];

const upsert = db.prepare(`
  INSERT INTO users (id, name, email, passwordHash) VALUES (@id, @name, @email, @passwordHash)
  ON CONFLICT(email) DO UPDATE SET name = excluded.name, passwordHash = excluded.passwordHash
`);

for (const u of users) {
  const passwordHash = bcrypt.hashSync(u.tempPassword, 10);
  const email = u.email.toLowerCase().trim();
  upsert.run({ id: crypto.randomBytes(8).toString('hex'), name: u.name, email, passwordHash });
  console.log(`Seeded user: ${email} (temp password: ${u.tempPassword})`);
}

console.log('\nDone. Have each user log in and note these are temporary passwords — there is no self-service reset flow yet, so change them by re-running this script with new env vars if needed.');
