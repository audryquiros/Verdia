import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { google } from 'googleapis';
import { env } from '../src/config/env.js';

const REDIRECT_URI = 'http://127.0.0.1:53682/oauth2callback';
const PORT = 53682;
const ENV_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../.env');
const SENDER_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

if (!env.GMAIL_SENDER_CLIENT_ID || !env.GMAIL_SENDER_CLIENT_SECRET || !env.GMAIL_SENDER_EMAIL) {
  console.error('Agrega GMAIL_SENDER_CLIENT_ID, GMAIL_SENDER_CLIENT_SECRET y GMAIL_SENDER_EMAIL al archivo backend/.env antes de continuar.');
  process.exit(1);
}

const oauth = new google.auth.OAuth2(
  env.GMAIL_SENDER_CLIENT_ID,
  env.GMAIL_SENDER_CLIENT_SECRET,
  REDIRECT_URI,
);
const state = randomBytes(24).toString('base64url');
const authorizationUrl = oauth.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: [SENDER_SCOPE],
  state,
});

function updateEnv(contents, values) {
  let lines = contents ? contents.split(/\r?\n/) : [];
  for (const [key, value] of Object.entries(values)) {
    lines = lines.filter((line) => !line.startsWith(`${key}=`));
    lines.push(`${key}=${value}`);
  }
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', REDIRECT_URI);
  if (url.pathname !== '/oauth2callback') {
    response.writeHead(404).end('Not found');
    return;
  }
  if (url.searchParams.get('state') !== state) {
    response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('No se pudo validar el inicio de autorización. Puedes cerrar esta ventana.');
    return;
  }
  if (url.searchParams.has('error')) {
    response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Google no autorizó el envío. Puedes cerrar esta ventana y revisar el terminal.');
    console.error(`Google canceló la autorización: ${url.searchParams.get('error')}`);
    server.close();
    return;
  }

  try {
    const { tokens } = await oauth.getToken(url.searchParams.get('code'));
    if (!tokens.refresh_token) throw new Error('Google no devolvió un refresh token. Ejecuta el proceso de nuevo y acepta el permiso solicitado.');
    oauth.setCredentials(tokens);
    const current = await readFile(ENV_PATH, 'utf8').catch((error) => (error.code === 'ENOENT' ? '' : Promise.reject(error)));
    await writeFile(ENV_PATH, updateEnv(current, {
      GMAIL_SENDER_REFRESH_TOKEN: tokens.refresh_token,
    }), { encoding: 'utf8', mode: 0o600 });

    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(
      '<!doctype html><meta charset="utf-8"><title>Verdia</title><p>Cuenta emisora autorizada. Puedes cerrar esta ventana y volver al terminal.</p>',
    );
    console.info(`Autorización lista para ${env.GMAIL_SENDER_EMAIL}. El refresh token se guardó en backend/.env y no se imprimió.`);
    server.close();
  } catch (error) {
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('No se pudo completar la autorización. Revisa el terminal y vuelve a intentarlo.');
    console.error(`No se pudo completar la autorización de Gmail: ${error.message}`);
    server.close();
  }
});

server.on('error', (error) => {
  console.error(`No se pudo iniciar el callback local (${error.message}). Cierra la aplicación que esté usando el puerto ${PORT} y vuelve a intentar.`);
  process.exitCode = 1;
});

server.listen(PORT, '127.0.0.1', () => {
  console.info('Abre este enlace en tu navegador e inicia sesión con la cuenta que enviará los correos de Verdia:');
  console.info(authorizationUrl);
  console.info('El permiso solicitado es únicamente enviar correos; el token se guardará en backend/.env sin mostrarse en pantalla.');
});
