'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('casos_soporte');
    if (!columns.categoria) {
      await queryInterface.addColumn('casos_soporte', 'categoria', {
        type: Sequelize.ENUM('CUENTA', 'ACCESO', 'FUNCIONALIDAD', 'VERA', 'SEGURIDAD', 'OTRO'),
        allowNull: false,
        defaultValue: 'OTRO',
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('casos_soporte');
    if (columns.categoria) await queryInterface.removeColumn('casos_soporte', 'categoria');
  },
};
