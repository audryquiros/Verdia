# Reglas financieras de Verdia

## Tengo

`Tengo = suma de saldos de cuentas activas`

Todas las cuentas reales del usuario forman parte de Tengo.

Un Sobre de meta **no es una cuenta** y por eso nunca se crea como una cuenta adicional.

## Apartado

Apartado representa dinero de Tengo que todavía se considera comprometido para gastos futuros.

Por categoría:

- presupuesto pendiente = `max(límite - gasto confirmado, 0)`
- planificados = suma de gastos esperados de la categoría
- apartado de la categoría = `max(presupuesto pendiente, planificados)`

No se debe contar dos veces el mismo dinero.

Las deudas personales y el saldo pendiente de tarjetas no se descuentan automáticamente.

## Monto libre

`Monto libre = Tengo - Apartado`

Tengo ya refleja los gastos confirmados que realmente salieron de cuentas, por lo que esos gastos no se vuelven a restar.

## Metas y Sobres

Una meta tiene un **Sobre lógico**, no una cuenta propia.

El Sobre puede estar asociado a una cuenta existente mediante `accountId` para indicar dónde está guardado físicamente el dinero, pero esa asociación es informativa y no crea una cuenta adicional.

- Crear una meta no crea una cuenta.
- El saldo de la meta representa cuánto dinero está asignado a ese Sobre.
- Aportar a una meta aumenta el saldo del Sobre lógico.
- Retirar de una meta reduce el saldo del Sobre lógico.
- Los aportes y retiros de la meta sí se registran como movimientos confirmados.
- Un aporte reduce el saldo disponible de la cuenta asociada y aumenta el saldo del Sobre.
- Un retiro aumenta el saldo disponible de la cuenta asociada y reduce el saldo del Sobre.
- La cuenta asociada sirve para saber dónde está guardado físicamente el dinero del Sobre, pero el Sobre no es una cuenta independiente.
- El objetivo de la meta es una referencia y no crea dinero ni una cuenta.

## Tarjetas

Una compra con débito es un gasto confirmado de la cuenta asociada y reduce Tengo inmediatamente.

Una compra con crédito:

- es un gasto confirmado en la fecha de compra;
- aumenta la deuda de la tarjeta;
- no reduce Tengo porque todavía no salió dinero de una cuenta.

El pago de la tarjeta:

- reduce Tengo;
- reduce la deuda de la tarjeta;
- no crea un segundo gasto.

El saldo pendiente de la tarjeta no se descuenta automáticamente de Monto libre.

## Deudas personales

El saldo de una deuda no reduce automáticamente Monto libre.

Solo los movimientos reales correspondientes afectan las cuentas y, por tanto, Tengo/Monto libre.
