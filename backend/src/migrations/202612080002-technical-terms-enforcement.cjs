'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('usuarios')) return;
    const columns = await queryInterface.describeTable('usuarios');
    const additions = {
      admin_denial_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      admin_denial_window_at: { type: Sequelize.DATE, allowNull: true },
      technical_strikes: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      suspension_until: { type: Sequelize.DATE, allowNull: true },
      pending_security_notice: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      permanent_ban_at: { type: Sequelize.DATE, allowNull: true },
      permanent_ban_delete_at: { type: Sequelize.DATE, allowNull: true },
    };
    for (const [name, definition] of Object.entries(additions)) {
      if (!columns[name]) await queryInterface.addColumn('usuarios', name, definition);
    }

    if (!tables.includes('infracciones_tecnicas')) {
      await queryInterface.createTable('infracciones_tecnicas', {
        id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        usuario_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        correo_hash: { type: Sequelize.STRING(64), allowNull: false },
        senal: { type: Sequelize.STRING(80), allowNull: false },
        intento_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        sancion: { type: Sequelize.STRING(40), allowNull: false },
        suspension_hasta: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
      await queryInterface.addIndex('infracciones_tecnicas', ['usuario_id', 'created_at'], { name: 'idx_infracciones_tecnicas_usuario_fecha' });
    }
    if (!tables.includes('bloqueos_terminos')) {
      await queryInterface.createTable('bloqueos_terminos', {
        correo_hash: { type: Sequelize.STRING(64), primaryKey: true },
        motivo: { type: Sequelize.STRING(255), allowNull: false },
        creado_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
    }
  },

  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('bloqueos_terminos')) await queryInterface.dropTable('bloqueos_terminos');
    if (tables.includes('infracciones_tecnicas')) await queryInterface.dropTable('infracciones_tecnicas');
    const users = tables.includes('usuarios') ? await queryInterface.describeTable('usuarios') : {};
    for (const column of ['admin_denial_count', 'admin_denial_window_at', 'technical_strikes', 'suspension_until', 'pending_security_notice', 'permanent_ban_at', 'permanent_ban_delete_at']) {
      if (users[column]) await queryInterface.removeColumn('usuarios', column);
    }
  },
};
