require('dotenv').config();
const fs = require('node:fs');

const ssl = process.env.DB_SSL === 'true' || process.env.NODE_ENV === 'production'
  ? {
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: true,
        ...(process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}),
      },
    },
  }
  : {};

const connection = (environment) => {
  const connectionUrl = environment === 'test' ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
  return connectionUrl
    ? { use_env_variable: environment === 'test' ? 'DATABASE_URL_TEST' : 'DATABASE_URL', dialect: 'postgres', ...ssl, logging: false }
  : {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: environment === 'test' ? process.env.DB_NAME_TEST || 'verdia_test' : process.env.DB_NAME || 'verdia',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    dialect: 'postgres',
    ...ssl,
    logging: false,
  };
};

module.exports = {
  development: connection('development'),
  test: connection('test'),
  production: connection('production'),
};
