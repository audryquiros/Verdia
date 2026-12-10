# ADR 0002: Vera propone; la persona decide

- **Estado:** Aceptado para el comportamiento técnico observado.
- **Fecha:** 2026-12-10
- **Decide:** Responsable de producto e ingeniería de Verdia.

## Contexto

Vera interpreta consultas, correo y documentos que pueden contener información financiera personal. Un error al clasificar un ingreso, un gasto o una transferencia podría alterar saldos y reportes. También existe creación asistida de cuentas, presupuestos, metas, deudas y servicios.

## Decisión

- Vera puede redactar respuestas y preparar propuestas estructuradas.
- El modelo no crea ni confirma movimientos financieros por su cuenta. La persona debe revisar y confirmar cada propuesta.
- Una transferencia entre cuentas propias requiere evidencia explícita de la cuenta y dirección; no se deduce de dos avisos solo por compartir importe.
- Si monto, moneda, fecha, cuenta o naturaleza no se distinguen con claridad, no se debe proponer un movimiento definitivo: se pide aclaración o se deja sin propuesta.
- Mantener separación por usuario/espacio financiero y entregar a Vera solo el contexto necesario para la operación.
- Cambiar esta frontera de decisión requiere un ADR nuevo, revisión de seguridad/privacidad y aprobación explícita de producto.

## Alternativas consideradas

- Confirmación automática de movimientos: descartada por riesgo de alterar los registros financieros por una inferencia incorrecta.
- Permitir que Vera solo converse, sin preparar propuestas: menos riesgo, pero elimina el flujo principal de revisión asistida.

## Consecuencias

La confirmación humana reduce el riesgo de acciones automáticas, pero no evita errores en la sugerencia ni garantiza que la persona detecte todos los errores. Deben medirse y corregirse falsos positivos/negativos, especialmente transferencias y avisos ambiguos. La confirmación se aplica en la interfaz y debe reforzarse siempre en el backend.

## Cómo se verifica

Revisar `backend/src/services/vera/conversation.service.js`, `backend/src/services/vera/movementProposal.service.js`, `backend/src/rag/ragService.js` y los endpoints de propuestas en `backend/src/routes/vera.routes.js`. Verificar que el endpoint de confirmación valida propietario, estado y datos antes de crear o alterar registros financieros.
