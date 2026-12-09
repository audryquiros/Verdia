import { CURRENT_TERMS_VERSION } from '../config/legalTerms.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy.js';

export function validateLoginPayload(req, res, next) {
  const { email, password } = req.body || {};
  const validEmail = typeof email === 'string' && email.trim().length > 0 && email.length <= 254;
  const validPassword = typeof password === 'string' && password.length > 0 && password.length <= 1024;

  if (!validEmail || !validPassword) {
    return res.status(400).json({ message: 'Correo y contraseña válidos son obligatorios.' });
  }

  return next();
}

export function validatePasswordRecoveryRequest(req, res, next) {
  const email = req.body?.email;
  if (typeof email !== 'string' || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return reject(res, 'Ingresa un correo válido.');
  }
  req.body.email = email.trim().toLowerCase();
  return next();
}

export function validatePasswordReset(req, res, next) {
  const { token, newPassword } = req.body || {};
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) return reject(res, 'El enlace no es válido o venció. Solicita uno nuevo.');
  if (!isStrongPassword(newPassword)) return reject(res, PASSWORD_POLICY_MESSAGE);
  return next();
}

export function validateRegisterPayload(req, res, next) {
  const { email, password, nombre, apellido, termsAccepted, termsVersion } = req.body || {};
  const validEmail = typeof email === 'string'
    && email.trim().length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validPassword = isStrongPassword(password);
  const validName = typeof nombre === 'string' && nombre.trim().length > 0 && nombre.trim().length <= 120;
  const validSurname = apellido === undefined || apellido === null
    || (typeof apellido === 'string' && apellido.trim().length <= 120);

  if (!validEmail || !validPassword || !validName || !validSurname || termsAccepted !== true || termsVersion !== CURRENT_TERMS_VERSION) {
    return res.status(400).json({ message: !validEmail || !validPassword || !validName || !validSurname
      ? (!validPassword ? PASSWORD_POLICY_MESSAGE : 'Ingresa un nombre y un correo válido.')
      : 'Debes aceptar la versión vigente de los Términos y condiciones para crear tu cuenta.' });
  }

  req.body.email = email.trim().toLowerCase();
  req.body.nombre = nombre.trim();
  req.body.apellido = typeof apellido === 'string' && apellido.trim() ? apellido.trim() : null;
  return next();
}

function reject(res, message) {
  return res.status(400).json({ message });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const MAX_VERA_DOCUMENT_BYTES = 5 * 1024 * 1024;
const VERA_DOCUMENT_TYPES = {
  pdf: ['application/pdf'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  txt: ['text/plain'],
  csv: ['text/csv', 'application/csv', 'application/vnd.ms-excel'],
  json: ['application/json', 'text/json'],
  xml: ['application/xml', 'text/xml'],
};

function validateVeraAttachment(attachment) {
  if (!isRecord(attachment)) return 'El archivo adjunto no es válido.';
  const { fileName, mimeType, contentBase64 } = attachment;
  if (typeof fileName !== 'string' || !fileName.trim() || fileName.length > 180 || /[\\/]/.test(fileName)) {
    return 'El nombre del archivo no es válido.';
  }
  const extension = fileName.split('.').pop()?.toLowerCase();
  const allowedMimeTypes = VERA_DOCUMENT_TYPES[extension];
  if (!allowedMimeTypes || typeof mimeType !== 'string' || !allowedMimeTypes.includes(mimeType.toLowerCase())) {
    return 'Vera acepta archivos PDF, DOCX, TXT, CSV, JSON o XML.';
  }
  if (typeof contentBase64 !== 'string' || contentBase64.length === 0 || contentBase64.length % 4 !== 0) {
    return 'No se pudo leer el archivo adjunto.';
  }
  const size = contentBase64.length / 4 * 3
    - (contentBase64.endsWith('==') ? 2 : contentBase64.endsWith('=') ? 1 : 0);
  if (size <= 0 || size > MAX_VERA_DOCUMENT_BYTES) {
    return 'El archivo debe pesar como máximo 5 MB.';
  }
  const decoded = Buffer.from(contentBase64, 'base64');
  if (decoded.toString('base64') !== contentBase64) return 'No se pudo leer el archivo adjunto.';
  return null;
}

export function validateFinanceState(req, res, next) {
  const data = req.body?.data;
  if (!isRecord(data)) return reject(res, 'El estado financiero debe ser un objeto.');
  if (data.settings !== undefined && !isRecord(data.settings)) return reject(res, 'La configuración financiera no es válida.');

  const collections = ['accounts', 'cards', 'debts', 'goals', 'budgets', 'movements', 'services'];
  for (const name of collections) {
    if (data[name] === undefined) continue;
    if (!Array.isArray(data[name]) || data[name].length > 5000 || data[name].some((item) => !isRecord(item))) {
      return reject(res, `La colección ${name} no es válida.`);
    }
  }

  return next();
}

export function validateSupportCasePayload(req, res, next) {
  const { asunto, mensaje, origen, categoria } = req.body || {};
  if (typeof asunto !== 'string' || !asunto.trim() || asunto.trim().length > 180) {
    return reject(res, 'El asunto es obligatorio y debe tener como máximo 180 caracteres.');
  }
  if (typeof mensaje !== 'string' || !mensaje.trim() || mensaje.trim().length > 10000) {
    return reject(res, 'El mensaje es obligatorio y debe tener como máximo 10000 caracteres.');
  }
  if (origen !== undefined && !['USUARIO', 'VERA'].includes(origen)) {
    return reject(res, 'El origen del caso no es válido.');
  }
  if (categoria !== undefined && !['CUENTA', 'ACCESO', 'FUNCIONALIDAD', 'VERA', 'SEGURIDAD', 'OTRO'].includes(categoria)) {
    return reject(res, 'La categoría del caso no es válida.');
  }
  return next();
}

export function validateSupportMessagePayload(req, res, next) {
  const { content } = req.body || {};
  if (typeof content !== 'string' || !content.trim() || content.trim().length > 10000) {
    return reject(res, 'El mensaje es obligatorio y debe tener como máximo 10000 caracteres.');
  }
  return next();
}

export function validateSupportPatch(req, res, next) {
  const { status, priority, category, assignToMe } = req.body || {};
  const validStatus = ['NUEVO', 'EN_PROGRESO', 'ESPERANDO_USUARIO', 'RESUELTO', 'CERRADO'];
  const validPriority = ['BAJA', 'NORMAL', 'ALTA', 'URGENTE'];
  const validCategory = ['CUENTA', 'ACCESO', 'FUNCIONALIDAD', 'VERA', 'SEGURIDAD', 'OTRO'];
  if (status === undefined && priority === undefined && category === undefined && assignToMe === undefined) return reject(res, 'Indica una categoría, estado, prioridad o asignación para actualizar.');
  if (status !== undefined && !validStatus.includes(status)) return reject(res, 'El estado del caso no es válido.');
  if (priority !== undefined && !validPriority.includes(priority)) return reject(res, 'La prioridad del caso no es válida.');
  if (category !== undefined && !validCategory.includes(category)) return reject(res, 'La categoría del caso no es válida.');
  if (assignToMe !== undefined && typeof assignToMe !== 'boolean') return reject(res, 'La asignación debe ser verdadera o falsa.');
  return next();
}

export function validateRagQuery(req, res, next) {
  const { query, limit, spaceId } = req.body || {};
  if (typeof query !== 'string' || !query.trim() || query.trim().length > 4000) {
    return reject(res, 'La consulta es obligatoria y debe tener como máximo 4000 caracteres.');
  }
  if (limit !== undefined && (!Number.isInteger(Number(limit)) || Number(limit) < 1 || Number(limit) > 10)) {
    return reject(res, 'El límite de resultados debe estar entre 1 y 10.');
  }
  if (spaceId !== undefined && (!/^\d+$/.test(String(spaceId)) || Number(spaceId) <= 0)) {
    return reject(res, 'El espacio financiero indicado no es válido.');
  }
  return next();
}

export function validateAdminVeraPreview(req, res, next) {
  const { message, history } = req.body || {};
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 4000) {
    return reject(res, 'Escribe una consulta de hasta 4000 caracteres.');
  }
  if (history !== undefined && (!Array.isArray(history) || history.length > 8 || history.some((item) => (
    !item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string' || item.content.length > 4000
  )))) {
    return reject(res, 'El historial de prueba no es válido.');
  }
  req.body.message = message.trim();
  return next();
}

export function validateAdminVeraFeedback(req, res, next) {
  const { question, answer, rating, note, sources } = req.body || {};
  if (typeof question !== 'string' || !question.trim() || question.trim().length > 4000
    || typeof answer !== 'string' || !answer.trim() || answer.trim().length > 8000) {
    return reject(res, 'La pregunta y la respuesta son obligatorias y deben ser válidas.');
  }
  if (!['helpful', 'improve'].includes(rating)) return reject(res, 'La valoración no es válida.');
  if (note !== undefined && (typeof note !== 'string' || note.trim().length > 1000)) return reject(res, 'La observación debe tener hasta 1000 caracteres.');
  if (sources !== undefined && (!Array.isArray(sources) || sources.length > 5 || sources.some((item) => typeof item !== 'string' || item.length > 255))) return reject(res, 'Las fuentes indicadas no son válidas.');
  req.body.question = question.trim();
  req.body.answer = answer.trim();
  return next();
}

export function validateVeraChat(req, res, next) {
  const { message, conversationId, attachment } = req.body || {};
  if (message !== undefined && (typeof message !== 'string' || message.trim().length > 4000)) {
    return reject(res, 'El mensaje debe tener como máximo 4000 caracteres.');
  }
  if (attachment !== undefined) {
    const attachmentError = validateVeraAttachment(attachment);
    if (attachmentError) return reject(res, attachmentError);
  }
  if (!(typeof message === 'string' && message.trim()) && attachment === undefined) {
    return reject(res, 'Escribe un mensaje o adjunta un documento para Vera.');
  }
  if (conversationId !== undefined && conversationId !== null
    && (!/^\d{1,20}$/.test(String(conversationId)) || BigInt(conversationId) <= 0n)) {
    return reject(res, 'El identificador de conversación no es válido.');
  }
  req.body.message = typeof message === 'string' && message.trim()
    ? message.trim()
    : 'Analiza el documento adjunto y resume la información financiera relevante.';
  if (attachment) req.body.attachment = { ...attachment, fileName: attachment.fileName.trim() };
  return next();
}

export function validateMovementProposalConfirmation(req, res, next) {
  const { accountId, categoryId, originAccountId, destinationAccountId, date } = req.body || {};
  const isTransfer = originAccountId !== undefined || destinationAccountId !== undefined;
  if (isTransfer) {
    const validOrigin = /^\d{1,20}$/.test(String(originAccountId || '')) && BigInt(originAccountId) > 0n;
    const validDestination = /^\d{1,20}$/.test(String(destinationAccountId || '')) && BigInt(destinationAccountId) > 0n;
    if (!validOrigin || !validDestination || String(originAccountId) === String(destinationAccountId)) {
      return reject(res, 'Selecciona dos cuentas distintas para la transferencia.');
    }
  } else if (!/^\d{1,20}$/.test(String(accountId || '')) || BigInt(accountId) <= 0n) {
    return reject(res, 'Selecciona una cuenta válida.');
  }
  if (categoryId !== undefined && categoryId !== null
    && (!/^\d{1,20}$/.test(String(categoryId)) || BigInt(categoryId) <= 0n)) {
    return reject(res, 'La categoría seleccionada no es válida.');
  }
  if (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return reject(res, 'La fecha debe tener el formato AAAA-MM-DD.');
  }
  return next();
}

export function validateAdminUserAccessChange(req, res, next) {
  const { status, reason } = req.body || {};
  if (!['ACTIVO', 'BLOQUEADO'].includes(status)) return reject(res, 'Solo puedes bloquear o reactivar el acceso de una cuenta.');
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.trim().length > 500) {
    return reject(res, 'Escribe un motivo de entre 5 y 500 caracteres para dejarlo en auditoría.');
  }
  req.body.reason = reason.trim();
  return next();
}

export function validateAdminInvitationPayload(req, res, next) {
  const { email, role } = req.body || {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254) return reject(res, 'Ingresa un correo válido.');
  if (!['CRM_SUPPORT', 'CRM_ANALYST', 'CRM_CONTENT'].includes(role)) return reject(res, 'Selecciona un rol interno válido.');
  req.body.email = email.trim().toLowerCase();
  return next();
}

export function validateAdminInvitationAcceptance(req, res, next) {
  const { nombre, apellido, password } = req.body || {};
  if (typeof req.params?.token !== 'string' || !/^[a-f0-9]{64}$/.test(req.params.token)) return reject(res, 'El enlace de invitación no es válido.');
  if (typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length > 120) return reject(res, 'Ingresa tu nombre.');
  if (apellido !== undefined && apellido !== null && (typeof apellido !== 'string' || apellido.trim().length > 120)) return reject(res, 'El apellido no es válido.');
  if (!isStrongPassword(password)) return reject(res, PASSWORD_POLICY_MESSAGE);
  req.body.nombre = nombre.trim();
  req.body.apellido = typeof apellido === 'string' && apellido.trim() ? apellido.trim() : null;
  return next();
}

export function validateAdminInvitationToken(req, res, next) {
  if (typeof req.params?.token !== 'string' || !/^[a-f0-9]{64}$/.test(req.params.token)) return reject(res, 'El enlace de invitación no es válido.');
  return next();
}

export function validateNumericId(req, res, next) {
  if (!/^\d{1,20}$/.test(String(req.params?.id || '')) || BigInt(req.params.id) <= 0n) {
    return reject(res, 'El identificador no es válido.');
  }
  return next();
}

export function validateAccountProfile(req, res, next) {
  const { nombre, apellido } = req.body || {};
  if (!isRecord(req.body) || Object.keys(req.body).some((key) => !['nombre', 'apellido'].includes(key))) {
    return reject(res, 'Solo puedes actualizar tu nombre y apellido desde esta pantalla.');
  }
  if (typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length > 120) {
    return reject(res, 'El nombre es obligatorio y debe tener como máximo 120 caracteres.');
  }
  if (apellido !== undefined && apellido !== null && (typeof apellido !== 'string' || apellido.trim().length > 120)) {
    return reject(res, 'El apellido debe tener como máximo 120 caracteres.');
  }
  req.body.nombre = nombre.trim();
  req.body.apellido = typeof apellido === 'string' ? apellido.trim() : '';
  return next();
}

export function validateAccountPreferences(req, res, next) {
  const value = req.body || {};
  const allowed = ['language', 'primaryCurrency', 'theme', 'textSize', 'highContrast', 'colorVision', 'fireflies', 'notifications'];
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some((key) => !allowed.includes(key))) {
    return reject(res, 'Las preferencias enviadas no son válidas.');
  }
  if (value.language !== undefined && value.language !== 'es') return reject(res, 'Por ahora, el idioma disponible es Español.');
  if (value.primaryCurrency !== undefined && !['CRC', 'USD'].includes(value.primaryCurrency)) return reject(res, 'Selecciona CRC o USD como moneda principal.');
  if (value.theme !== undefined && !['light', 'dark'].includes(value.theme)) return reject(res, 'El tema seleccionado no es válido.');
  if (value.textSize !== undefined && !['small', 'medium', 'large'].includes(value.textSize)) return reject(res, 'El tamaño de texto seleccionado no es válido.');
  if (value.highContrast !== undefined && typeof value.highContrast !== 'boolean') return reject(res, 'La preferencia de contraste no es válida.');
  if (value.colorVision !== undefined && !['normal', 'protanopia', 'deuteranopia', 'tritanopia'].includes(value.colorVision)) return reject(res, 'La adaptación de color seleccionada no es válida.');
  if (value.fireflies !== undefined && typeof value.fireflies !== 'boolean') return reject(res, 'La preferencia de luciérnagas no es válida.');
  if (value.notifications !== undefined) {
    const allowedNotifications = ['commitments', 'goals', 'services', 'vera', 'product', 'monthlyReport'];
    if (!value.notifications || typeof value.notifications !== 'object' || Array.isArray(value.notifications)
      || Object.entries(value.notifications).some(([key, enabled]) => !allowedNotifications.includes(key) || typeof enabled !== 'boolean')) {
      return reject(res, 'Las preferencias de notificación no son válidas.');
    }
  }
  if (!Object.keys(value).length) return reject(res, 'Indica qué preferencia quieres guardar.');
  return next();
}

export function validatePasswordChange(req, res, next) {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 1024) {
    return reject(res, 'Escribe tu contraseña actual.');
  }
  if (!isStrongPassword(newPassword)) {
    return reject(res, PASSWORD_POLICY_MESSAGE);
  }
  return next();
}

export function validateRagSync(req, res, next) {
  const { spaceId, folderId } = req.body || {};
  const globalCorpus = String(spaceId || '').trim().toLowerCase() === 'global';
  if (!globalCorpus && (!/^\d{1,20}$/.test(String(spaceId || '')) || BigInt(spaceId) <= 0n)) {
    return reject(res, 'El espacio financiero indicado no es válido.');
  }
  if (folderId !== undefined && (typeof folderId !== 'string' || !folderId.trim() || folderId.length > 255)) {
    return reject(res, 'La carpeta de origen no es válida.');
  }
  return next();
}
