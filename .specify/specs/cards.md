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
