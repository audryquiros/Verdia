import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import pg from 'pg';
import 'dotenv/config';

const { Client } = pg;
const file = process.argv[2];
if (!file) throw new Error('Debes indicar un archivo SQL.');

const sql = await fs.readFile(file, 'utf8');
const connection = new Client({
  ...(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'verdia',
    }),
  ...(process.env.DB_SSL === 'true' || process.env.NODE_ENV === 'production'
    ? {
      ssl: {
        rejectUnauthorized: true,
        ...(process.env.DB_SSL_CA ? { ca: fsSync.readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}),
      },
    }
    : {}),
});

try {
  await connection.connect();
  await connection.query(sql);
  console.log(`SQL ejecutado correctamente: ${file}`);
} finally {
  await connection.end();
}
