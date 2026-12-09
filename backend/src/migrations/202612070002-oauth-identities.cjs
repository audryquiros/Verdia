'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('identidades_oauth')) return;
    await queryInterface.createTable('identidades_oauth', {
      id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
      usuario_id: { type: Sequelize.BIGINT, allowNull: false },
      proveedor: { type: Sequelize.ENUM('GOOGLE', 'MICROSOFT'), allowNull: false },
      subject: { type: Sequelize.STRING(255), allowNull: false },
      correo_proveedor: { type: Sequelize.STRING(255), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });
    await queryInterface.addConstraint('identidades_oauth', {
      fields: ['proveedor', 'subject'], type: 'unique', name: 'uq_identidad_oauth_proveedor_subject',
    });
    await queryInterface.addConstraint('identidades_oauth', {
      fields: ['usuario_id', 'proveedor'], type: 'unique', name: 'uq_identidad_oauth_usuario_proveedor',
    });
  },
  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('identidades_oauth')) await queryInterface.dropTable('identidades_oauth');
  },
};
