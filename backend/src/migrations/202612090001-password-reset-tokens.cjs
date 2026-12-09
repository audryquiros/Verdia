'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const userColumns = await queryInterface.describeTable('usuarios');
    if (!userColumns.reporte_mensual_ultimo_periodo) {
      await queryInterface.addColumn('usuarios', 'reporte_mensual_ultimo_periodo', { type: Sequelize.STRING(7), allowNull: true });
    }
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('password_reset_tokens')) return;
    await queryInterface.createTable('password_reset_tokens', {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true, allowNull: false },
      usuario_id: { type: Sequelize.BIGINT, allowNull: false },
      token_hash: { type: Sequelize.STRING(64), allowNull: false, unique: true },
      expira_at: { type: Sequelize.DATE, allowNull: false },
      consumido_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });
    await queryInterface.addIndex('password_reset_tokens', ['usuario_id', 'expira_at'], { name: 'idx_password_reset_user_expiry' });
    await queryInterface.addConstraint('password_reset_tokens', {
      fields: ['usuario_id'], type: 'foreign key', name: 'fk_password_reset_user',
      references: { table: 'usuarios', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
    });
  },

  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('password_reset_tokens')) await queryInterface.dropTable('password_reset_tokens');
    if (tables.includes('usuarios')) {
      const columns = await queryInterface.describeTable('usuarios');
      if (columns.reporte_mensual_ultimo_periodo) await queryInterface.removeColumn('usuarios', 'reporte_mensual_ultimo_periodo');
    }
  },
};
