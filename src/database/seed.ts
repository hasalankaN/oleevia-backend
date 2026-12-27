/**
 * Seeds the first admin user and the singleton app settings row.
 *
 *   yarn db:seed
 *
 * Env: DATABASE_URL, ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD, ADMIN_SEED_NAME
 */
import * as dotenv from 'dotenv';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import * as schema from './schema';
import { ADMIN_PRIVILEGES } from '../admin/privileges';

dotenv.config();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not defined');

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });

  const email = (process.env.ADMIN_SEED_EMAIL || 'admin@oleeviya.com').toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('ADMIN_SEED_PASSWORD must be set (min 8 characters)');
  }

  const existing = await db.query.adminUsers.findFirst({ where: eq(schema.adminUsers.email, email) });
  if (existing) {
    await db
      .update(schema.adminUsers)
      .set({
        name: process.env.ADMIN_SEED_NAME || existing.name,
        passwordHash: await bcrypt.hash(password, 10),
        role: 'Admin',
        privileges: [...ADMIN_PRIVILEGES],
        status: 'active',
        updatedAt: new Date(),
      })
      .where(eq(schema.adminUsers.id, existing.id));
    console.log(`Updated admin ${email}`);
  } else {
    await db.insert(schema.adminUsers).values({
      name: process.env.ADMIN_SEED_NAME || 'Oleeviya Admin',
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'Admin',
      privileges: [...ADMIN_PRIVILEGES],
      status: 'active',
    });
    console.log(`Created admin ${email}`);
  }

  await db.insert(schema.appSettings).values({ id: 'default' }).onConflictDoNothing();
  console.log('App settings ready');

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
