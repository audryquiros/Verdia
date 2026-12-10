import { Sequelize } from 'sequelize';
import { env } from './env.js';

const connectionOptions = {
  dialect: 'postgres',
  ...(env.DB_SSL || env.NODE_ENV === 'production'
    ? { dialectOptions: { ssl: { require: true, rejectUnauthorized: true } } }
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
