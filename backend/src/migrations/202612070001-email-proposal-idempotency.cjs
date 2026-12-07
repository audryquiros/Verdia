'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('fuentes_mensaje');
    if (!columns.usuario_id) {
      await queryInterface.addColumn('fuentes_mensaje', 'usuario_id', {
        type: Sequelize.BIGINT, allowNull: true,
      });
    }
    if (!columns.clave_idempotencia) {
      await queryInterface.addColumn('fuentes_mensaje', 'clave_idempotencia', {
        type: Sequelize.STRING(255), allowNull: true,
      });
    }
    const indexes = await queryInterface.showIndex('fuentes_mensaje');
    if (!indexes.some((index) => index.name === 'uq_fuente_mensaje_idempotencia')) {
      await queryInterface.addIndex('fuentes_mensaje', ['clave_idempotencia'], {
        name: 'uq_fuente_mensaje_idempotencia', unique: true,
      });
    }
    if (!indexes.some((index) => index.name === 'idx_fuente_email_daily_limit')) {
      await queryInterface.addIndex('fuentes_mensaje', ['usuario_id', 'tipo', 'created_at'], {
        name: 'idx_fuente_email_daily_limit',
      });
    }
  },
  async down(queryInterface) {
    const indexes = await queryInterface.showIndex('fuentes_mensaje');
    if (indexes.some((index) => index.name === 'uq_fuente_mensaje_idempotencia')) {
      await queryInterface.removeIndex('fuentes_mensaje', 'uq_fuente_mensaje_idempotencia');
    }
    if (indexes.some((index) => index.name === 'idx_fuente_email_daily_limit')) {
      await queryInterface.removeIndex('fuentes_mensaje', 'idx_fuente_email_daily_limit');
    }
    const columns = await queryInterface.describeTable('fuentes_mensaje');
    if (columns.clave_idempotencia) await queryInterface.removeColumn('fuentes_mensaje', 'clave_idempotencia');
    if (columns.usuario_id) await queryInterface.removeColumn('fuentes_mensaje', 'usuario_id');
  },
};
