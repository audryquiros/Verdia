import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRENT_TERMS_VERSION } from '../src/config/legalTerms.js';
import { CURRENT_PRIVACY_NOTICE_VERSION } from '../src/config/legalPrivacy.js';
import {
  validateFinanceState,
  validateAccountPreferences,
  validateAccountProfile,
  validatePasswordChange,
  validateLoginPayload,
  validateRegisterPayload,
  validateNumericId,
  validateRagQuery,
  validateRagSync,
  validateSupportCasePayload,
  validateSupportMessagePayload,
  validateSupportPatch,
  validateVeraChat,
} from '../src/middlewares/validate.middleware.js';
import { extractText } from '../src/rag/textExtractor.js';

function invoke(middleware, req) {
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  let nextCalled = false;
  middleware(req, response, () => { nextCalled = true; });
  return { response, nextCalled };
}

test('login validation accepts frontend payload and rejects malformed fields', () => {
  assert.equal(invoke(validateLoginPayload, { body: { email: 'a@b.test', password: 'pass' } }).nextCalled, true);
  assert.equal(invoke(validateLoginPayload, { body: { email: ['a@b.test'], password: 'pass' } }).response.statusCode, 400);
});

test('registration validation normalizes identity fields and rejects weak input', () => {
  const req = { body: { email: '  New.User@Example.test ', password: 'Password-123!', nombre: '  Ana  ', apellido: ' Solís ', termsAccepted: true, termsVersion: CURRENT_TERMS_VERSION, privacyNoticeVersion: CURRENT_PRIVACY_NOTICE_VERSION, adultConfirmed: true } };
  assert.equal(invoke(validateRegisterPayload, req).nextCalled, true);
  assert.equal(req.body.email, 'new.user@example.test');
  assert.equal(req.body.nombre, 'Ana');
  assert.equal(req.body.apellido, 'Solís');
  assert.equal(invoke(validateRegisterPayload, { body: { email: 'bad', password: 'short', nombre: '' } }).response.statusCode, 400);
});

test('finance-state validation accepts the current collection shape and blocks malformed collections', () => {
  assert.equal(invoke(validateFinanceState, { body: { data: { settings: { baseCurrency: 'CRC' }, accounts: [], cards: [], movements: [], services: [] } } }).nextCalled, true);
  assert.equal(invoke(validateFinanceState, { body: { data: { movements: [{ id: 'm1' }, null] } } }).response.statusCode, 400);
});

test('support validators accept current app values and reject invalid enums or oversized text', () => {
  assert.equal(invoke(validateSupportCasePayload, { body: { asunto: 'Ayuda', mensaje: 'Consulta', origen: 'VERA' } }).nextCalled, true);
  assert.equal(invoke(validateSupportMessagePayload, { body: { content: 'Respuesta' } }).nextCalled, true);
  assert.equal(invoke(validateSupportPatch, { body: { status: 'EN_PROGRESO' } }).nextCalled, true);
  assert.equal(invoke(validateSupportPatch, { body: { status: 'ADMIN' } }).response.statusCode, 400);
});

test('RAG and identifier validators enforce bounded input formats', () => {
  assert.equal(invoke(validateRagQuery, { body: { query: 'Balance mensual', limit: 5, spaceId: 1 } }).nextCalled, true);
  assert.equal(invoke(validateRagQuery, { body: { query: 'Balance mensual', limit: 50 } }).response.statusCode, 400);
  assert.equal(invoke(validateRagSync, { body: { spaceId: '1', folderId: 'folder' } }).nextCalled, true);
  assert.equal(invoke(validateRagSync, { body: { spaceId: 'global' } }).nextCalled, true);
  assert.equal(invoke(validateNumericId, { params: { id: '12' } }).nextCalled, true);
  assert.equal(invoke(validateNumericId, { params: { id: '12x' } }).response.statusCode, 400);
});

test('account management validators accept supported profile and preference updates only', () => {
  const profile = { body: { nombre: '  Ana ', apellido: ' Solís ' } };
  assert.equal(invoke(validateAccountProfile, profile).nextCalled, true);
  assert.equal(profile.body.nombre, 'Ana');
  assert.equal(profile.body.apellido, 'Solís');
  assert.equal(invoke(validateAccountProfile, { body: { nombre: 'Ana', email: 'new@example.test' } }).response.statusCode, 400);
  assert.equal(invoke(validateAccountPreferences, { body: { theme: 'dark', primaryCurrency: 'USD', fireflies: false } }).nextCalled, true);
  assert.equal(invoke(validateAccountPreferences, { body: { theme: 'auto' } }).response.statusCode, 400);
  assert.equal(invoke(validateAccountPreferences, { body: { notifications: { product: true, admin: true } } }).response.statusCode, 400);
  assert.equal(invoke(validatePasswordChange, { body: { currentPassword: 'Current-pass123!', newPassword: 'New-pass456!' } }).nextCalled, true);
  assert.equal(invoke(validatePasswordChange, { body: { currentPassword: '', newPassword: 'short' } }).response.statusCode, 400);
});

test('Vera accepts supported document attachments and rejects invalid or oversized files', () => {
  const valid = { fileName: 'estado.csv', mimeType: 'text/csv', contentBase64: Buffer.from('fecha,monto\n2026-12-01,500').toString('base64') };
  const request = { body: { attachment: valid } };
  assert.equal(invoke(validateVeraChat, request).nextCalled, true);
  assert.match(request.body.message, /documento adjunto/i);
  assert.equal(invoke(validateVeraChat, { body: { message: 'Hola' } }).nextCalled, true);
  assert.equal(invoke(validateVeraChat, { body: { attachment: { ...valid, fileName: 'estado.csv', mimeType: 'application/octet-stream' } } }).response.statusCode, 400);
  assert.equal(invoke(validateVeraChat, { body: { attachment: { ...valid, contentBase64: Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64') } } }).response.statusCode, 400);
});

test('Vera document extractor reads CSV MIME variants as UTF-8 text', async () => {
  const buffer = Buffer.from('fecha,monto\n2026-12-01,500');
  assert.match(await extractText({ buffer, mimeType: 'application/vnd.ms-excel', fileName: 'estado.csv' }), /2026-12-01/);
});
