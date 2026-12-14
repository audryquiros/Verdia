# ADR 0004 · Análisis de comprobantes de servicios

- **Estado:** Implementado en código. Configuración y tratamiento externo pendientes de verificar en producción.
- **Fecha:** 2026-12-13

El flujo de Pagos de servicios usa Groq para detectar el total pagado y la moneda. Los PDF con texto usan el modelo de texto configurado. Para imágenes se usa `GROQ_RECEIPT_VISION_MODEL`, cuyo valor predeterminado es `qwen/qwen3.8-27b`. El modelo no recibe el monto estimado, la cuenta ni el historial de Vera. El frontend compara importes en la misma moneda y permite introducir el monto manualmente.

El endpoint autenticado procesa el archivo en memoria y devuelve un resultado de lectura sin escribir en conversaciones ni en el estado financiero. Solo el formulario registra un pago planificado con el nombre del archivo y los datos revisados. El movimiento queda sujeto a confirmación de la persona, conforme al [ADR 0002](0002-decisiones-y-propuestas-de-vera.md).

El aviso de privacidad y el formulario describen la transferencia para análisis. La región, los subencargados y la retención de Groq e infraestructura requieren evidencia del despliegue. [Documentación de visión de Groq](https://console.groq.com/docs/vision).
