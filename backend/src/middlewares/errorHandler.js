export function errorHandler(error, _req, res, _next) {
  console.error('[Verdia API]', error);

  const status = error.statusCode || error.status || 500;
  res.status(status).json({
    message: error.expose || status < 500 ? (error.message || 'Solicitud inválida.') : 'Error interno del servidor.',
    ...(error.code ? { code: error.code } : {}),
    ...(error.reportAvailableUntil ? { reportAvailableUntil: error.reportAvailableUntil } : {}),
    ...(error.suspensionUntil ? { suspensionUntil: error.suspensionUntil } : {}),
  });
}
