'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('integraciones_correo')) return;
    await queryInterface.createTable('integraciones_correo', {
      id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
      usuario_id: { type: Sequelize.BIGINT, allowNull: false, references: { model: 'usuarios', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      proveedor: { type: Sequelize.ENUM('GMAIL', 'OUTLOOK'), allowNull: false },
      correo: { type: Sequelize.STRING(255), allowNull: false },
      tokens_cifrados: { type: Sequelize.BLOB('long'), allowNull: false },
      iv: { type: Sequelize.STRING(24), allowNull: false },
      auth_tag: { type: Sequelize.STRING(32), allowNull: false },
      remitentes_permitidos: { type: Sequelize.JSON, allowNull: false },
      mensajes_procesados: { type: Sequelize.JSON, allowNull: false },
      ultimo_analisis_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });
    await queryInterface.addConstraint('integraciones_correo', {
      fields: ['usuario_id', 'proveedor'], type: 'unique', name: 'uq_integracion_correo_usuario_proveedor',
    });
  },
  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('integraciones_correo')) await queryInterface.dropTable('integraciones_correo');
  },
};
