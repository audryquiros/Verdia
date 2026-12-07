'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('usuarios');
    if (!columns.preferencias) {
      await queryInterface.addColumn('usuarios', 'preferencias', {
        type: Sequelize.JSON,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('usuarios');
    if (columns.preferencias) await queryInterface.removeColumn('usuarios', 'preferencias');
  },
};
