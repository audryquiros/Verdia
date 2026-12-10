# ADR 0003: persistencia y transferencias de datos

- **Estado:** Propuesto; falta evidencia de región y configuración efectiva de proveedores externos.
- **Fecha:** 2026-12-10
- **Decide:** Responsable de producto e ingeniería de Verdia.

## Contexto

El backend requiere PostgreSQL en producción y puede conectarse a servicios externos para inicio de sesión, lectura opcional de correo, conocimiento documental, generación con Vera, notificaciones y tipos de cambio. El repositorio muestra los flujos de aplicación, pero no la región real de cada servicio, sus subencargados ni las políticas efectivas de retención externas.

## Decisión

- Usar PostgreSQL como persistencia principal; datos financieros se vinculan a espacios financieros y las conversaciones a su usuario propietario.
- Mantener secretos y tokens OAuth solo en el backend; tokens de correo cifrados antes de guardarlos.
- Conectar correo solo por decisión de la persona, con permisos de lectura y remitentes autorizados; enviar al modelo únicamente el aviso seleccionado para analizar.
- No afirmar una región, residencia, borrado externo ni plazo de backup de proveedor sin evidencia fechada de consola o contrato.
- Antes de aprobar una nueva transferencia, documentar proveedor, propósito, campos enviados, país/región, subencargados, retención, eliminación, contrato y contacto responsable en el inventario.
- Revisar el inventario y el aviso público de privacidad antes de ampliar scopes OAuth o habilitar una integración.

## Alternativas consideradas

- Procesar todo dentro de infraestructura propia: daría más control sobre transferencias, pero requeriría sustituir servicios externos hoy utilizados.
- Declarar residencia regional basándose en la ubicación esperada del proveedor: descartado porque no hay evidencia de la configuración productiva efectiva.

## Consecuencias

El sistema documenta controles locales observables y declara como pendientes las condiciones externas no verificadas. La política pública debe seguir describiendo estas incertidumbres hasta confirmarlas. Para cerrar esta decisión se necesitan evidencia de regiones de hosting y base de datos, backups, proveedor de IA, correo, Drive, tipo de cambio, contratos y retenciones externas.

## Cómo se verifica

Revisar `backend/src/config/database.js`, `backend/src/config/env.js`, `render.yaml`, `backend/src/services/mailIntegration.service.js`, `backend/src/rag/googleDrive.js`, `backend/src/rag/providers/` y `backend/src/services/exchangeRate.service.js`; contrastar cada uno con la configuración y contrato vigentes de producción.
