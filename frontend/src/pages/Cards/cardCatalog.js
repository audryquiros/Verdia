/**
 * Catálogo de respaldo para la interfaz de Tarjetas.
 *
 * La fuente principal sigue siendo catalogo_tarjetas mediante la API.
 * Este catálogo local evita que el selector quede vacío si la API está
 * temporalmente inaccesible durante el desarrollo. Los mismos códigos,
 * nombres, categorías e imágenes existen en la migración de BD.
 */
export const CARD_CATALOG = [
  ['verdia-forest', 'Verde Bosque', 'Naturales', '/card-designs/verdia-forest.svg'],
  ['verdia-jade', 'Jade Natural', 'Naturales', '/card-designs/verdia-jade.svg'],
  ['verdia-mint', 'Menta Suave', 'Naturales', '/card-designs/verdia-mint.svg'],
  ['verdia-ocean', 'Océano', 'Naturales', '/card-designs/verdia-ocean.svg'],
  ['verdia-violet', 'Violeta Verdia', 'Coloridos', '/card-designs/verdia-violet.svg'],
  ['verdia-sunset', 'Atardecer', 'Coloridos', '/card-designs/verdia-sunset.svg'],
  ['verdia-rose', 'Rosa Mineral', 'Coloridos', '/card-designs/verdia-rose.svg'],
  ['verdia-citrus', 'Cítrico', 'Coloridos', '/card-designs/verdia-citrus.svg'],
  ['verdia-midnight', 'Medianoche', 'Elegantes', '/card-designs/verdia-midnight.svg'],
  ['verdia-plum', 'Ciruela', 'Elegantes', '/card-designs/verdia-plum.svg'],
  ['verdia-graphite', 'Grafito', 'Minimalistas', '/card-designs/verdia-graphite.svg'],
  ['verdia-sand', 'Arena', 'Minimalistas', '/card-designs/verdia-sand.svg'],
].map(([codigo, nombre, categoria, imageUrl], index) => ({
  id: `local-${index + 1}`,
  codigo,
  banco: 'Genérica',
  marca: 'GENERICA',
  tipo: 'CREDITO',
  nombre,
  categoria,
  category: categoria,
  moneda: 'CRC',
  imagen_url: imageUrl,
  imageUrl,
  activa: true,
}));

export function getCatalogCard(id) {
  return CARD_CATALOG.find((item) => String(item.id) === String(id)) || null;
}

export function getCatalogOptions() {
  return CARD_CATALOG;
}
