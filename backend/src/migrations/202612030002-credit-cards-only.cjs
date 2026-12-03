'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tarjetas = await queryInterface.describeTable('tarjetas');
    if (!tarjetas.banco) {
      await queryInterface.addColumn('tarjetas', 'banco', {
        type: Sequelize.STRING(120),
        allowNull: false,
        defaultValue: 'Otro',
        after: 'cuenta_id',
      });
    }

    // El catálogo representa diseños visuales de Verdia, no productos bancarios reales.
    await queryInterface.bulkUpdate('catalogo_tarjetas', { banco: 'Genérica', tipo: 'CREDITO' }, {}, {});

    // El dominio de Verdia para esta sección queda limitado a tarjetas de crédito.
    await queryInterface.bulkUpdate('tarjetas', { tipo: 'CREDITO' }, {}, {});
    await queryInterface.changeColumn('catalogo_tarjetas', 'tipo', {
      type: Sequelize.ENUM('CREDITO'),
      allowNull: false,
    });
    await queryInterface.changeColumn('tarjetas', 'tipo', {
      type: Sequelize.ENUM('CREDITO'),
      allowNull: false,
    });
  },

  async down(queryInterface) {
    const tarjetas = await queryInterface.describeTable('tarjetas');
    if (tarjetas.banco) await queryInterface.removeColumn('tarjetas', 'banco');
  },
};
