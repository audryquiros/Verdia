'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('usuarios')) return;
    const columns = await queryInterface.describeTable('usuarios');
    if (!columns.edad_minima_confirmada_at) {
      await queryInterface.addColumn('usuarios', 'edad_minima_confirmada_at', { type: Sequelize.DATE, allowNull: true });
    }
    if (!columns.aviso_privacidad_version) {
      await queryInterface.addColumn('usuarios', 'aviso_privacidad_version', { type: Sequelize.STRING(32), allowNull: true });
    }
    if (!columns.aviso_privacidad_aceptado_at) {
      await queryInterface.addColumn('usuarios', 'aviso_privacidad_aceptado_at', { type: Sequelize.DATE, allowNull: true });
    }
  },
  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('usuarios')) return;
    const columns = await queryInterface.describeTable('usuarios');
    if (columns.aviso_privacidad_aceptado_at) await queryInterface.removeColumn('usuarios', 'aviso_privacidad_aceptado_at');
    if (columns.aviso_privacidad_version) await queryInterface.removeColumn('usuarios', 'aviso_privacidad_version');
    if (columns.edad_minima_confirmada_at) await queryInterface.removeColumn('usuarios', 'edad_minima_confirmada_at');
  },
};
