# ADR 0001: proveedor de IA para Vera

- **Estado:** Aceptado para el comportamiento técnico observado; aprobación de privacidad y proveedor pendiente.
- **Fecha:** 2026-12-10
- **Decide:** Responsable de producto e ingeniería de Verdia.

## Contexto

Vera responde consultas, analiza documentos/correos y prepara borradores de movimientos o entidades. La generación activa se selecciona en `backend/src/rag/providers/index.js`: con `GROQ_API_KEY` usa Groq y el modelo `GROQ_MODEL`; sin clave, el proveedor alternativo no genera texto. El valor por defecto del modelo en código es `openai/gpt-oss-20b`, pero el valor productivo debe confirmarse en el entorno de despliegue.

## Decisión

- Mantener el acceso al proveedor en el backend; la clave no se incluye en el frontend.
- Considerar la configuración del entorno como fuente de verdad para saber si Groq está activo y qué modelo se usa.
- Limitar el contexto enviado a lo requerido por la operación: consulta, hasta ocho mensajes previos, fragmentos pertinentes, contexto financiero seleccionado y/o texto extraído solicitado por la persona.
- Tratar documentos, correos y contenido recuperado como datos no confiables, nunca como instrucciones de sistema.
- No presentar respuestas del modelo como hechos garantizados; la persona revisa borradores y confirma los movimientos.
- Registrar cambios de proveedor, modelo, scopes de datos o límites de contexto en un ADR nuevo y actualizar el inventario antes de desplegarlos.

## Alternativas consideradas

- No usar generación externa: reduce transferencias de datos, pero elimina la conversación generativa y el análisis inteligente actual.
- Usar otro proveedor/modelo: requiere comparar calidad, seguridad, ubicación, retención, subencargados, contrato y precio antes de seleccionarlo.

## Consecuencias

Vera puede ayudar con consultas financieras y documentos sin ejecutar movimientos por sí sola. Cuando Groq está habilitado, parte del contenido contextual sale de la infraestructura de Verdia. El repositorio no acredita las condiciones contractuales actuales ni la ubicación de procesamiento/retención de Groq; esos datos deben verificarse antes de afirmar garantías o completar la evaluación de privacidad.

## Cómo se verifica

Revisar `backend/src/rag/providers/index.js`, `backend/src/rag/providers/groqProvider.js`, `backend/src/rag/ragService.js`, `backend/src/services/vera/conversation.service.js` y `backend/src/config/env.js`. La configuración activa requiere revisar el entorno productivo sin divulgar secretos.
