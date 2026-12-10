# Pagos de servicios

## Alcance implementado

La pantalla de Pagos de servicios permite registrar y mantener servicios recurrentes, consultar próximos vencimientos e historial, y registrar un pago asociado a una cuenta. Los datos financieros se sincronizan con PostgreSQL mediante la API. Un pago crea un movimiento planificado y solo afecta saldos cuando la persona lo confirma.

Al registrar un pago, el frontend conserva el nombre del archivo de comprobante como referencia. El archivo no se carga a un almacenamiento seguro; no se debe presentar el flujo actual como almacenamiento de documentos.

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
