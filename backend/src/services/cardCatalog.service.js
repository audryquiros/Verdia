export async function getActiveCardCatalog(db, filters = {}) {
  const where = { activa: true };
  if (filters.banco) where.banco = filters.banco;
  if (filters.tipo) where.tipo = filters.tipo;
  if (filters.moneda) where.moneda = filters.moneda;

  return db.CatalogoTarjeta.findAll({
    where,
    order: [['banco', 'ASC'], ['tipo', 'ASC'], ['nombre', 'ASC']],
    attributes: ['id', 'codigo', 'banco', 'marca', 'tipo', 'nombre', 'categoria', 'moneda', 'imagen_url', 'activa'],
  });
}
