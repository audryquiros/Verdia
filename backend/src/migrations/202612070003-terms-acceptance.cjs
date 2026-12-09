'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('usuarios')) return;
    const columns = await queryInterface.describeTable('usuarios');
    if (!columns.terminos_version) {
      await queryInterface.addColumn('usuarios', 'terminos_version', { type: Sequelize.STRING(32), allowNull: true });
    }
    if (!columns.terminos_aceptados_at) {
      await queryInterface.addColumn('usuarios', 'terminos_aceptados_at', { type: Sequelize.DATE, allowNull: true });
    }
  },
  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('usuarios')) return;
    const columns = await queryInterface.describeTable('usuarios');
    if (columns.terminos_aceptados_at) await queryInterface.removeColumn('usuarios', 'terminos_aceptados_at');
    if (columns.terminos_version) await queryInterface.removeColumn('usuarios', 'terminos_version');
  },
};
