'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('usuarios', 'estado', {
      type: Sequelize.ENUM('ACTIVO', 'BLOQUEADO', 'ELIMINADO', 'CIERRE_PENDIENTE'),
      allowNull: false,
      defaultValue: 'ACTIVO',
    });

    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('respaldos_cierre_cuenta')) {
      await queryInterface.createTable('respaldos_cierre_cuenta', {
        id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        usuario_id: { type: Sequelize.BIGINT, allowNull: false, unique: true },
        backup_cifrado: { type: Sequelize.BLOB('long'), allowNull: false },
        iv: { type: Sequelize.STRING(24), allowNull: false },
        auth_tag: { type: Sequelize.STRING(32), allowNull: false },
        expira_at: { type: Sequelize.DATE, allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
      await queryInterface.addConstraint('respaldos_cierre_cuenta', {
        fields: ['usuario_id'], type: 'foreign key', name: 'fk_respaldo_cierre_usuario',
        references: { table: 'usuarios', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
      });
      await queryInterface.addIndex('respaldos_cierre_cuenta', ['expira_at'], { name: 'idx_respaldo_cierre_expira' });
    }
  },

  async down(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('respaldos_cierre_cuenta')) await queryInterface.dropTable('respaldos_cierre_cuenta');
    await queryInterface.sequelize.query("UPDATE usuarios SET estado = 'ELIMINADO' WHERE estado = 'CIERRE_PENDIENTE'");
    await queryInterface.changeColumn('usuarios', 'estado', {
      type: Sequelize.ENUM('ACTIVO', 'BLOQUEADO', 'ELIMINADO'),
      allowNull: false,
      defaultValue: 'ACTIVO',
    });
  },
};
