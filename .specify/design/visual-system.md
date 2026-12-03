# Design — Sistema visual

## Identidad
- Forest Green `#285E45`
- Soft Green `#A9D29A`
- Cream `#F3F6EF`
- Graphite `#26342B`
- Sage `#E4EDE1`
- White `#FFFFFF`

## Tipografía
- Outfit ExtraBold: logo/wordmark.
- Outfit: títulos y destacados.
- Nunito Sans: texto, interfaz y contenido.

## Principios
- natural;
- clara;
- tranquila;
- moderna;
- humana;
- no bancaria/fría.

La decoración orgánica nunca debe competir con cifras, balances o acciones.

## Responsive
Desktop:
- sidebar fija;
- dashboard modular;
- comparaciones amplias.

Mobile:
- navegación inferior;
- tarjetas apiladas;
- acciones táctiles.

Mobile no es desktop comprimido.


## Color semántico por moneda

Las categorías conservan su color semántico entre pantallas. Cuando un elemento financiero corresponde a **USD**, el color primario de la categoría debe usar una variante más oscura de la misma familia cromática para diferenciar la moneda sin perder la identidad de la categoría.

| Categoría | CRC | USD |
|---|---|---|
| Alimentación | `#D96845` | `#A54F34` |
| Servicios | `#D49A24` | `#A1751B` |
| Transporte | `#7658C7` | `#5A4397` |
| Entretenimiento | `#D9788E` | `#A55B6C` |
| Salud | `#4F8FC4` | `#3C6D95` |
| Hogar | `#B87945` | `#8C5C34` |
| Salario | `#5876A8` | `#435A80` |
| Viajes | `#E28A3B` | `#AC692D` |
| Tecnología | `#5876C9` | `#435A99` |
| Educación | `#A65BB8` | `#7E458C` |
| Emergencias | `#D45C5C` | `#A14646` |
| Préstamos | `#9A6247` | `#754A36` |
| Tarjetas | `#5B7895` | `#455B71` |
| Vivienda | `#8068B8` | `#614F8C` |
| Otros | `#7A7D85` | `#5D5F65` |

**Regla:** esta variante USD debe aplicarse en todos los lugares donde el color de categoría sea visible: iconos, badges, montos y visualizaciones del Dashboard, Movimientos y demás módulos que reutilicen el sistema de categorías. No se debe crear una paleta USD independiente por pantalla. La fuente única es `frontend/src/utils/categoryColors.js`.


## KPI Monto libre — regla visual

`Monto libre` usa el mismo lenguaje visual de los KPI superiores: fondo semántico verde suave, marco interior blanco, icono en contenedor blanco y tipografía de alta jerarquía. El título aparece encima de los valores. CRC y USD se presentan como bloques separados por un divisor sutil para mejorar la lectura y evitar sobreposición. La tarjeta no incluye una explicación larga dentro del KPI.
