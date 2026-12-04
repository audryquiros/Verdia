# MoneyInput

Campo compartido para montos financieros.

- Presenta separador de miles con punto y decimales con coma (formato es-CR).
- Recibe `value` como string o número.
- `onChange` entrega un string numérico normalizado con punto decimal y sin separadores de miles.
- Ejemplos: `100000` se presenta como `100.000`; `1250.50` como `1.250,50`.
- Usa `inputMode="decimal"` para facilitar la entrada en dispositivos móviles.

No usar `Number()` sobre el texto visible formateado; el valor entregado por `onChange` ya está normalizado.
