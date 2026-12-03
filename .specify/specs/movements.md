# SPEC — Movimientos

## Requisitos
- tabla/listado con fecha, descripción, categoría y monto;
- acción de nuevo movimiento dentro del área principal;
- búsqueda inicialmente como icono;
- al activar búsqueda, mostrar campo;
- filtros y acción principal alineados;
- mantener separación entre planificado y confirmado;
- no modificar otras pantallas por cambios específicos de Movimientos.

- al seleccionar la moneda, las cuentas de origen deben limitarse a cuentas activas de esa moneda con saldo disponible positivo; las cuentas destino pueden incluir saldo cero porque pueden recibir fondos;
- la selección de moneda debe limpiar selecciones de cuenta incompatibles;
- permitir comparar el período seleccionado con el mismo mes del año anterior, mostrando ingresos, gastos, neto y cantidad de movimientos confirmados;
- los colores de categoría deben conservar su identidad semántica; en USD se usa la variante USD más oscura definida en el sistema visual, aplicada en iconos, badges y montos.

## Tarjetas de crédito

- Si el método de pago seleccionado es **Tarjeta de crédito**, mostrar únicamente las tarjetas de crédito registradas.
- La selección debe ser visual, usando una mini tarjeta que permita distinguir banco, marca, últimos cuatro dígitos y diseño.
- La mini tarjeta reutiliza el diseño elegido en `catalogo_tarjetas`.
- La selección guarda la tarjeta relacionada al movimiento (`tarjeta_id` / `cardId`).
- Si no existen tarjetas de crédito registradas, mostrar un estado vacío claro en lugar de un selector sin opciones.
- Una compra con tarjeta de crédito permanece como `GASTO` con `paymentMethod = credit_card` y aumenta el saldo de la tarjeta; no reduce inmediatamente el saldo de las cuentas.
