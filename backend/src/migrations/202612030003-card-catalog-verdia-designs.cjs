'use strict';

const designs = [
  ['verdia-forest', 'Genérica', 'GENERICA', 'CREDITO', 'Verde Bosque', 'Naturales', 'CRC', '/card-designs/verdia-forest.svg'],
  ['verdia-jade', 'Genérica', 'GENERICA', 'CREDITO', 'Jade Natural', 'Naturales', 'CRC', '/card-designs/verdia-jade.svg'],
  ['verdia-mint', 'Genérica', 'GENERICA', 'CREDITO', 'Menta Suave', 'Naturales', 'CRC', '/card-designs/verdia-mint.svg'],
  ['verdia-ocean', 'Genérica', 'GENERICA', 'CREDITO', 'Océano', 'Naturales', 'CRC', '/card-designs/verdia-ocean.svg'],
  ['verdia-violet', 'Genérica', 'GENERICA', 'CREDITO', 'Violeta Verdia', 'Coloridos', 'CRC', '/card-designs/verdia-violet.svg'],
  ['verdia-sunset', 'Genérica', 'GENERICA', 'CREDITO', 'Atardecer', 'Coloridos', 'CRC', '/card-designs/verdia-sunset.svg'],
  ['verdia-rose', 'Genérica', 'GENERICA', 'CREDITO', 'Rosa Mineral', 'Coloridos', 'CRC', '/card-designs/verdia-rose.svg'],
  ['verdia-midnight', 'Genérica', 'GENERICA', 'CREDITO', 'Medianoche', 'Elegantes', 'CRC', '/card-designs/verdia-midnight.svg'],
  ['verdia-plum', 'Genérica', 'GENERICA', 'CREDITO', 'Ciruela', 'Elegantes', 'CRC', '/card-designs/verdia-plum.svg'],
  ['verdia-graphite', 'Genérica', 'GENERICA', 'CREDITO', 'Grafito', 'Minimalistas', 'CRC', '/card-designs/verdia-graphite.svg'],
  ['verdia-sand', 'Genérica', 'GENERICA', 'CREDITO', 'Arena', 'Minimalistas', 'CRC', '/card-designs/verdia-sand.svg'],
  ['verdia-citrus', 'Genérica', 'GENERICA', 'CREDITO', 'Cítrico', 'Coloridos', 'CRC', '/card-designs/verdia-citrus.svg'],
];

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('catalogo_tarjetas');
    if (!table.categoria) {
      await queryInterface.addColumn('catalogo_tarjetas', 'categoria', { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'Naturales', after: 'nombre' });
    }

    for (const [codigo, banco, marca, tipo, nombre, categoria, moneda, imagen_url] of designs) {
      const [rows] = await queryInterface.sequelize.query('SELECT id FROM catalogo_tarjetas WHERE codigo = ?', { replacements: [codigo] });
      if (rows.length) {
        await queryInterface.sequelize.query(
          'UPDATE catalogo_tarjetas SET banco=?, marca=?, tipo=?, nombre=?, categoria=?, moneda=?, imagen_url=?, activa=? WHERE codigo=?',
          { replacements: [banco, marca, tipo, nombre, categoria, moneda, imagen_url, true, codigo] },
        );
      } else {
        await queryInterface.bulkInsert('catalogo_tarjetas', [{ codigo, banco, marca, tipo, nombre, categoria, moneda, imagen_url, activa: true, created_at: new Date(), updated_at: new Date() }]);
      }
    }

    // Deja fuera los antiguos registros que mezclaban marca y diseño; los conservamos solo si ya están usados.
    await queryInterface.sequelize.query(
      `UPDATE catalogo_tarjetas SET activa=? WHERE codigo NOT IN (${designs.map(() => '?').join(',')})`,
      { replacements: [false, ...designs.map((d) => d[0])] },
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('catalogo_tarjetas', { codigo: designs.map((d) => d[0]) });
    const table = await queryInterface.describeTable('catalogo_tarjetas');
    if (table.categoria) await queryInterface.removeColumn('catalogo_tarjetas', 'categoria');
  },
};
