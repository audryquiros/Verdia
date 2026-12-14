# Pagos de servicios

## Alcance implementado

La pantalla de Pagos de servicios permite registrar y mantener servicios recurrentes, consultar próximos vencimientos e historial, y registrar un pago asociado a una cuenta. Los datos financieros se sincronizan con PostgreSQL mediante la API. Un pago crea un movimiento planificado y solo afecta saldos cuando la persona lo confirma.

Al seleccionar un comprobante, Vera intenta leer el total, su moneda y la fecha efectiva del pago. Admite JPG, PNG, WebP y PDF con texto de hasta cinco páginas, con un límite de 3 MiB por archivo para el análisis. La pantalla compara el total detectado con el monto estimado del servicio cuando las monedas coinciden y completa la fecha editable cuando puede identificarla. Los campos que requieran revisión pueden corregirse manualmente. El análisis envía a Groq la imagen o el texto extraído. Al registrar el pago se conservan el nombre del comprobante y los datos revisados.

Desde **Revisar pago**, en Historial o Últimos pagos, se pueden corregir el importe y la fecha de un pago pendiente. Guardar o confirmar actualiza juntos el pago y su movimiento. La fecha revisada del pago se usa para el movimiento y el historial. El periodo del servicio al que se aplicó el comprobante se conserva.

Las frecuencias disponibles son semanal, mensual, cada dos meses y anual. Los recordatorios son parte de la experiencia de la pantalla; esta guía no afirma que se envíen notificaciones externas programadas.

## Proveedores y enlaces

El formulario sugiere proveedores por categoría y permite escoger **Otro**. El nombre del servicio es opcional; cuando se omite, se forma con la categoría y el proveedor.

La aplicación ofrece enlaces iniciales a sitios oficiales para algunos proveedores de Costa Rica. Son accesos de navegación: Verdia no inicia sesión en sus portales, procesa pagos ni recibe confirmación automática. Para otros proveedores, no se inventan URLs.

El catálogo de `providerPaymentCatalog` está en `frontend/src/pages/Services/Services.jsx`. Es una ayuda inicial, no una lista exhaustiva ni una garantía de cobertura nacional. Las opciones de agua dependen de la localidad; SUTEL mantiene el registro de operadores de telecomunicaciones.

Referencias para mantener el catálogo:

- [ARESEP — electricidad](https://aresep.go.cr/electricidad/)
- [ARESEP — información general](https://aresep.go.cr/electricidad/informacion-general/)
- [SUTEL — operadores autorizados](https://www.sutel.go.cr/usuarios/operadores-autorizados)
- [SUTEL — listado de operadores](https://consultarntplus.sutel.go.cr/listado_operadores.html)

## Regla financiera

- Un pago de servicio se registra como movimiento planificado.
- Los movimientos planificados no cambian el balance real.
- La persona debe confirmar el movimiento para reflejarlo en la cuenta de origen.
- El enlace del proveedor es externo y no equivale a una integración de pago.
