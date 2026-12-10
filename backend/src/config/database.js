import { Sequelize } from 'sequelize';
import fs from 'node:fs';
import { env } from './env.js';

const ssl = env.DB_SSL || env.NODE_ENV === 'production'
  ? {
    require: true,
    rejectUnauthorized: true,
    ...(env.DB_SSL_CA ? { ca: fs.readFileSync(env.DB_SSL_CA, 'utf8') } : {}),
  }
  : undefined;

const connectionOptions = {
  dialect: 'postgres',
  ...(ssl
    ? { dialectOptions: { ssl } }
    : {}),
  logging: false,
  define: { underscored: true },
};

export const sequelize = env.DATABASE_URL
  ? new Sequelize(env.DATABASE_URL, connectionOptions)
  : new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
    ...connectionOptions,
    host: env.DB_HOST,
    port: env.DB_PORT,
  });

export async function testDatabaseConnection() {
  await sequelize.authenticate();
}
