import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: process.env.DB_NAME || 'verdia',
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  GOOGLE_DRIVE_FOLDER_ID: process.env.GOOGLE_DRIVE_FOLDER_ID || '',
  GOOGLE_APPLICATION_CREDENTIALS: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
  RAG_SPACE_ID: process.env.RAG_SPACE_ID || '',
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_MODEL: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  N8N_WEBHOOK_BASE_URL: process.env.N8N_WEBHOOK_BASE_URL || '',
  N8N_WEBHOOK_TOKEN: process.env.N8N_WEBHOOK_TOKEN || '',
  ACCOUNT_CLOSURE_ENCRYPTION_KEY: process.env.ACCOUNT_CLOSURE_ENCRYPTION_KEY || '',
  MAIL_OAUTH_STATE_SECRET: process.env.MAIL_OAUTH_STATE_SECRET || '',
  MAIL_TOKEN_ENCRYPTION_KEY: process.env.MAIL_TOKEN_ENCRYPTION_KEY || '',
  GOOGLE_MAIL_CLIENT_ID: process.env.GOOGLE_MAIL_CLIENT_ID || '',
  GOOGLE_MAIL_CLIENT_SECRET: process.env.GOOGLE_MAIL_CLIENT_SECRET || '',
  GOOGLE_MAIL_REDIRECT_URI: process.env.GOOGLE_MAIL_REDIRECT_URI || 'http://localhost:4000/api/mail/oauth/google/callback',
  OAUTH_STATE_SECRET: process.env.OAUTH_STATE_SECRET || process.env.MAIL_OAUTH_STATE_SECRET || '',
  GOOGLE_AUTH_CLIENT_ID: process.env.GOOGLE_AUTH_CLIENT_ID || process.env.GOOGLE_MAIL_CLIENT_ID || '',
  GOOGLE_AUTH_CLIENT_SECRET: process.env.GOOGLE_AUTH_CLIENT_SECRET || process.env.GOOGLE_MAIL_CLIENT_SECRET || '',
  GOOGLE_AUTH_REDIRECT_URI: process.env.GOOGLE_AUTH_REDIRECT_URI || 'http://localhost:4000/api/auth/oauth/google/callback',
  MICROSOFT_AUTH_CLIENT_ID: process.env.MICROSOFT_AUTH_CLIENT_ID || process.env.MICROSOFT_MAIL_CLIENT_ID || '',
  MICROSOFT_AUTH_CLIENT_SECRET: process.env.MICROSOFT_AUTH_CLIENT_SECRET || process.env.MICROSOFT_MAIL_CLIENT_SECRET || '',
  MICROSOFT_AUTHORITY: process.env.MICROSOFT_AUTHORITY || 'common',
  MICROSOFT_AUTH_REDIRECT_URI: process.env.MICROSOFT_AUTH_REDIRECT_URI || 'http://localhost:4000/api/auth/oauth/microsoft/callback',
  MICROSOFT_MAIL_CLIENT_ID: process.env.MICROSOFT_MAIL_CLIENT_ID || '',
  MICROSOFT_MAIL_CLIENT_SECRET: process.env.MICROSOFT_MAIL_CLIENT_SECRET || '',
  MICROSOFT_MAIL_REDIRECT_URI: process.env.MICROSOFT_MAIL_REDIRECT_URI || 'http://localhost:4000/api/mail/oauth/outlook/callback',
};

if (env.NODE_ENV === 'production') {
  const requiredVariables = ['CORS_ORIGIN', 'DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'GROQ_API_KEY', 'N8N_WEBHOOK_BASE_URL', 'N8N_WEBHOOK_TOKEN'];
  const missingVariables = requiredVariables.filter((name) => !process.env[name]?.trim());
  const usesLocalOrigin = /^https?:\/\/localhost(?::\d+)?$/i.test(env.CORS_ORIGIN);

  if (usesLocalOrigin && !missingVariables.includes('CORS_ORIGIN')) {
    missingVariables.push('CORS_ORIGIN (debe ser el origen público del frontend)');
  }

  try {
    const n8nUrl = new URL(env.N8N_WEBHOOK_BASE_URL);
    if (n8nUrl.protocol !== 'https:') missingVariables.push('N8N_WEBHOOK_BASE_URL (debe usar HTTPS en producción)');
  } catch {
    if (!missingVariables.includes('N8N_WEBHOOK_BASE_URL')) missingVariables.push('N8N_WEBHOOK_BASE_URL (URL no válida)');
  }
  if (env.N8N_WEBHOOK_TOKEN.length < 32 && !missingVariables.includes('N8N_WEBHOOK_TOKEN')) {
    missingVariables.push('N8N_WEBHOOK_TOKEN (debe tener al menos 32 caracteres)');
  }

  if (missingVariables.length) {
    throw new Error(`Configuración de producción incompleta: ${missingVariables.join(', ')}.`);
  }
}
