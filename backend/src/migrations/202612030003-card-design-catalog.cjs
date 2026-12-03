'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const catalog = await queryInterface.describeTable('catalogo_tarjetas');
    if (!catalog.estilo) {
      await queryInterface.addColumn('catalogo_tarjetas', 'estilo', {
        type: Sequelize.STRING(60),
        allowNull: true,
        after: 'nombre',
      });
    }

    await queryInterface.bulkUpdate('catalogo_tarjetas', {
      banco: 'Genérica',
      tipo: 'CREDITO',
      moneda: 'CRC',
      activa: true,
    }, {});

    const rows = await queryInterface.sequelize.query(
      'SELECT id, codigo FROM catalogo_tarjetas',
      { type: Sequelize.QueryTypes.SELECT },
    );
    const styles = {
      'verdia-verde-bosque': { nombre: 'Verde Bosque', estilo: 'forest' },
      'verdia-violeta-suave': { nombre: 'Violeta Suave', estilo: 'violet' },
      'verdia-medianoche': { nombre: 'Medianoche', estilo: 'midnight' },
      'verdia-atardecer': { nombre: 'Atardecer', estilo: 'sunset' },
      'verdia-rosa-mineral': { nombre: 'Rosa Mineral', estilo: 'rose' },
      'verdia-oceano': { nombre: 'Océano', estilo: 'ocean' },
      'verdia-arena': { nombre: 'Arena', estilo: 'sand' },
      'verdia-hojas': { nombre: 'Hojas Verdia', estilo: 'forest-leaves' },
    };
    for (const row of rows) {
      const value = styles[row.codigo];
      if (value) await queryInterface.bulkUpdate('catalogo_tarjetas', value, { id: row.id });
    }

    const count = rows.length;
    if (count < Object.keys(styles).length) {
      const existingCodes = new Set(rows.map((row) => row.codigo));
      const inserts = Object.entries(styles)
        .filter(([codigo]) => !existingCodes.has(codigo))
        .map(([codigo, value]) => ({
          codigo, banco: 'Genérica', marca: 'GENERICA', tipo: 'CREDITO',
          nombre: value.nombre, estilo: value.estilo, moneda: 'CRC', imagen_url: null, activa: true,
        }));
      if (inserts.length) await queryInterface.bulkInsert('catalogo_tarjetas', inserts);
    }
  },

  async down(queryInterface) {
    const catalog = await queryInterface.describeTable('catalogo_tarjetas');
    if (catalog.estilo) await queryInterface.removeColumn('catalogo_tarjetas', 'estilo');
  },
};
