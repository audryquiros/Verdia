# Tarjetas — especificación visual y de interacción

## Alcance

Esta especificación aplica a la pantalla **Tarjetas** y a la selección de tarjetas de crédito desde Movimientos.

- Verdia registra únicamente tarjetas de crédito en este módulo.
- Las tarjetas de débito no forman parte de la experiencia de Tarjetas.
- El saldo usado/pendiente de una tarjeta no se introduce manualmente: se calcula a partir de movimientos confirmados relacionados con esa tarjeta.

## Wallet

- La vista Wallet muestra una tarjeta a la vez dentro de un carrusel.
- Se puede cambiar de tarjeta mediante flechas laterales o indicadores inferiores.
- El carrusel conserva la tarjeta activa y sus datos asociados (saldo usado, corte, vencimiento y acciones).
- Si solo existe una tarjeta, los controles de navegación permanecen deshabilitados.

## Identidad visual de las tarjetas

- Cada tarjeta conserva su marca real (VISA, Mastercard, American Express, Discover, etc.).
- La marca no determina por sí sola el diseño visual.
- Cada tarjeta recibe un diseño genérico de Verdia seleccionado por el usuario desde `catalogo_tarjetas`.
- Los diseños pueden diferenciarse mediante color de fondo, degradados, formas decorativas, brillos sutiles y composición geométrica.
- Los diseños no representan productos bancarios reales ni intentan replicar tarjetas físicas de un banco.

## Información visible

La tarjeta muestra únicamente información no sensible:

- banco registrado por el usuario;
- marca;
- tipo Crédito;
- últimos cuatro dígitos;
- saldo usado/pendiente calculado;
- límite de crédito;
- disponible calculado;
- fechas de corte y pago;
- diseño seleccionado.

Nunca se muestran ni almacenan número completo, CVV o PIN.

## Registro de tarjeta

- El usuario selecciona el banco desde una lista de bancos habituales de Costa Rica o `Otro`.
- El usuario selecciona la marca y el diseño visual de Verdia.
- En la vista Wallet, las tarjetas se presentan como un carrusel vertical tipo stack: la tarjeta activa es protagonista y las tarjetas anterior/siguiente aparecen parcialmente arriba y abajo.
- La información financiera de la tarjeta activa se muestra en un panel lateral; las flechas verticales y el indicador `n de total` permiten navegar. El carrusel también admite rueda/trackpad en escritorio y conserva una disposición responsive.
- El usuario registra únicamente los últimos cuatro dígitos y los datos financieros necesarios.
- No se solicita ni almacena el número completo de tarjeta.
- El formulario es exclusivamente para tarjetas de crédito.

## Catálogo visual

- `catalogo_tarjetas` se conserva como catálogo global de **diseños genéricos de Verdia**.
- `tarjetas.catalogo_tarjeta_id` referencia el diseño seleccionado.
- El banco pertenece a la tarjeta del usuario, no al diseño.
- El catálogo puede contener nombre, marca, tipo, moneda, imagen/configuración visual y estado activo.
- No se usa el catálogo para inferir qué tarjeta bancaria real posee el usuario.

## Saldo de tarjeta

El saldo usado se calcula exclusivamente mediante movimientos confirmados:

`saldo usado = compras/cargos confirmados de la tarjeta - pagos confirmados de la tarjeta`

Los movimientos planificados o cancelados no afectan este cálculo.

El usuario no debe introducir manualmente el saldo usado como fuente de verdad.

## Selección desde Movimientos

Cuando el usuario selecciona **Método de pago → Tarjeta de crédito**:

- se muestran únicamente sus tarjetas de crédito registradas;
- cada opción utiliza una mini tarjeta visual basada en el diseño de `catalogo_tarjetas`;
- se muestran banco, marca, últimos cuatro dígitos y disponible calculado cuando exista límite;
- la tarjeta seleccionada queda visualmente marcada;
- si no existen tarjetas registradas, se muestra un estado vacío claro y se indica que debe registrar una tarjeta en Tarjetas.

La selección guarda la referencia de la tarjeta en el movimiento mediante `tarjeta_id` / `cardId` según la capa.


## Estado de cuenta y pagos por ciclo

- Cada estado de cuenta se registra como un periodo independiente asociado a una tarjeta.
- El usuario registra el importe de **pago total** indicado por el banco, el pago mínimo, el periodo, la fecha de emisión y la fecha límite.
- El importe del estado de cuenta queda como una fotografía del ciclo. Las compras posteriores al corte no modifican el total de ese estado de cuenta.
- Un mismo periodo no puede tener dos estados de cuenta para la misma tarjeta.
- Cada movimiento `card_payment` puede asociarse a un estado de cuenta mediante `statementId`.
- Solo los movimientos de pago `confirmed` asociados a ese estado de cuenta se acumulan como pagos realizados.
- `paidAmount` es la suma de pagos confirmados asociados al estado.
- `remainingAmount = max(totalAmount - paidAmount, 0)`.
- Estado `pending`: no hay pagos confirmados.
- Estado `partial`: existen pagos confirmados, pero no cubren el total.
- Estado `paid`: los pagos confirmados alcanzan o superan el pago total.
- Los movimientos planificados no reducen el saldo de la tarjeta ni el pendiente del estado de cuenta.
- Un estado de cuenta pagado permanece pagado aunque existan compras posteriores; esas compras pertenecen al saldo de ciclos posteriores.
- El pago sigue siendo una reducción de cuenta y deuda, nunca un segundo gasto.
- La confirmación del movimiento continúa siendo responsabilidad del usuario. La carga y lectura automática de comprobantes se implementará como una capacidad separada de captura asistida.

### Implementación actual del prototipo

- La pantalla utiliza `FinanceDataContext` y persistencia local en `localStorage`, igual que el resto del prototipo financiero.
- `cardStatements` se conserva junto con los datos locales y se calcula su progreso a partir de movimientos confirmados.
- La migración a persistencia MySQL debe incorporar una entidad propia de estados de cuenta y una referencia desde los movimientos; no se debe guardar el historial únicamente como campos mutables de `tarjetas`.
