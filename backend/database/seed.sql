-- Datos globales de referencia. Es seguro volver a ejecutar este archivo.
INSERT INTO "categorias" ("espacio_financiero_id", "nombre", "tipo", "sistema", "activa")
SELECT NULL, defaults.nombre, defaults.tipo, TRUE, TRUE
FROM (VALUES
  ('Salario', 'INGRESO'),
  ('Otros ingresos', 'INGRESO'),
  ('Alimentación', 'GASTO'),
  ('Vivienda', 'GASTO'),
  ('Transporte', 'GASTO'),
  ('Servicios', 'GASTO'),
  ('Salud', 'GASTO'),
  ('Entretenimiento', 'GASTO')
) AS defaults(nombre, tipo)
WHERE NOT EXISTS (
  SELECT 1 FROM "categorias" existing
  WHERE existing."espacio_financiero_id" IS NULL
    AND existing."nombre" = defaults.nombre
    AND existing."tipo" = defaults.tipo
);
