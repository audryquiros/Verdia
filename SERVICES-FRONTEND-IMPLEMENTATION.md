# Pagos de servicios — implementación frontend

## Incluido
- Alta, edición y eliminación de servicios en el estado persistido del frontend.
- Proveedor, nombre, categoría, referencia, monto estimado, moneda, frecuencia, vencimiento, anticipación del recordatorio y URL de pago.
- Resumen de montos y próximos vencimientos calculado a partir de los servicios registrados.
- Vista de servicios, próximos pagos e historial.
- Detalle del servicio con acceso al enlace de pago configurado por el usuario.
- Registro de pago con monto, fecha, cuenta de origen y selección de comprobante.
- El pago se crea como movimiento `planned`; confirmar desde la interfaz lo cambia a `confirmed`.
- Mensajes de confirmación mediante el Toast global inferior derecho.

## Pendiente de backend / BD
- Persistir servicios y pagos en MySQL mediante modelos, migraciones, rutas y servicios API.
- Almacenar los archivos de comprobante en almacenamiento seguro; esta versión solo conserva el nombre del archivo en los datos locales.
- Notificaciones reales programadas (anticipadas y el día del vencimiento), permisos y preferencias de notificación.
- OCR/interpretación de comprobantes con Vera. En esta versión el usuario registra los datos y confirma manualmente.
- Verificación/gestión de enlaces oficiales de proveedores. El enlace es ingresado por el usuario; Verdia no descubre ni valida automáticamente el sitio.
- Regla de cálculo de siguiente fecha para ciclos especiales y montos variables; por ahora se soportan frecuencias semanal, mensual, bimestral y anual.

## Regla financiera
- Adjuntar el comprobante detiene los avisos visuales del periodo y crea un movimiento planificado.
- El movimiento no afecta el balance hasta que el usuario pulse Confirmar.
- Se exige una cuenta de origen para confirmar el gasto y reflejarlo en el balance.
