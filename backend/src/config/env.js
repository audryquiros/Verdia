import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  SESSION_JWT_SECRET: process.env.SESSION_JWT_SECRET || '',
  AUTH_COOKIE_SAME_SITE: process.env.AUTH_COOKIE_SAME_SITE || 'Lax',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  DATABASE_URL: process.env.DATABASE_URL || '',
  DB_SSL: process.env.DB_SSL === 'true',
  DB_SSL_CA: process.env.DB_SSL_CA || '',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: Number(process.env.DB_PORT || 5432),
  DB_NAME: process.env.DB_NAME || 'verdia',
  DB_USER: process.env.DB_USER || 'postgres',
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
  const requiredVariables = ['CORS_ORIGIN', 'GROQ_API_KEY', 'SESSION_JWT_SECRET'];
  if (!env.DATABASE_URL) requiredVariables.push('DATABASE_URL');
  const missingVariables = requiredVariables.filter((name) => !process.env[name]?.trim());
  try {
    const frontendOrigin = new URL(env.CORS_ORIGIN);
    if (frontendOrigin.protocol !== 'https:' || frontendOrigin.origin !== env.CORS_ORIGIN
      || ['localhost', '127.0.0.1', '::1'].includes(frontendOrigin.hostname)) {
      missingVariables.push('CORS_ORIGIN (debe ser un origen HTTPS público, sin ruta ni barra final)');
    }
  } catch {
    missingVariables.push('CORS_ORIGIN (debe ser un origen HTTPS válido)');
  }

  if (env.N8N_WEBHOOK_BASE_URL || env.N8N_WEBHOOK_TOKEN) {
    if (!env.N8N_WEBHOOK_BASE_URL || !env.N8N_WEBHOOK_TOKEN) {
      missingVariables.push('n8n (configura URL y token juntos)');
    } else {
      try {
        const n8nUrl = new URL(env.N8N_WEBHOOK_BASE_URL);
        if (n8nUrl.protocol !== 'https:') missingVariables.push('N8N_WEBHOOK_BASE_URL (debe usar HTTPS en producción)');
      } catch {
        missingVariables.push('N8N_WEBHOOK_BASE_URL (URL no válida)');
      }
      if (env.N8N_WEBHOOK_TOKEN.length < 32) {
        missingVariables.push('N8N_WEBHOOK_TOKEN (debe tener al menos 32 caracteres)');
      }
    }
  }
  if (!/^[a-f\d]{64}$/i.test(env.SESSION_JWT_SECRET) && !missingVariables.includes('SESSION_JWT_SECRET')) {
    missingVariables.push('SESSION_JWT_SECRET (debe ser una clave aleatoria de 32 bytes en hexadecimal, 64 caracteres)');
  }
  if (!['Lax', 'Strict', 'None'].includes(env.AUTH_COOKIE_SAME_SITE)) {
    missingVariables.push('AUTH_COOKIE_SAME_SITE (usa Lax, Strict o None)');
  }

  const oauthApps = [
    ['Google', env.GOOGLE_AUTH_CLIENT_ID, env.GOOGLE_AUTH_CLIENT_SECRET, env.GOOGLE_AUTH_REDIRECT_URI],
    ['Microsoft', env.MICROSOFT_AUTH_CLIENT_ID, env.MICROSOFT_AUTH_CLIENT_SECRET, env.MICROSOFT_AUTH_REDIRECT_URI],
  ];
  for (const [provider, clientId, clientSecret, redirectUri] of oauthApps) {
    if (!clientId && !clientSecret) continue;
    if (!clientId || !clientSecret) missingVariables.push(`${provider} OAuth (configura ID y secreto juntos)`);
    try {
      if (new URL(redirectUri).protocol !== 'https:') missingVariables.push(`${provider} OAuth redirect URI (debe usar HTTPS en producción)`);
    } catch {
      missingVariables.push(`${provider} OAuth redirect URI (URL no válida)`);
    }
  }

  if (missingVariables.length) {
    throw new Error(`Configuración de producción incompleta: ${missingVariables.join(', ')}.`);
  }
  if (!/^postgres(?:ql)?:\/\//i.test(env.DATABASE_URL)) {
    throw new Error('Configuración de producción inválida: DATABASE_URL debe apuntar a PostgreSQL.');
  }
}
