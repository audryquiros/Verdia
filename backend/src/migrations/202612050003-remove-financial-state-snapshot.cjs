'use strict';

module.exports = {
  async up(queryInterface) {
    const tables = await queryInterface.showAllTables();
    const exists = tables.some((table) => String(typeof table === 'string' ? table : table.tableName).toLowerCase() === 'estado_financiero');
    if (exists) await queryInterface.dropTable('estado_financiero');
  },

  async down(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    const exists = tables.some((table) => String(typeof table === 'string' ? table : table.tableName).toLowerCase() === 'estado_financiero');
    if (!exists) {
      await queryInterface.createTable('estado_financiero', {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true, allowNull: false },
        espacio_financiero_id: { type: Sequelize.BIGINT, allowNull: false, unique: true, references: { model: 'espacios_financieros', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
        datos: { type: Sequelize.JSON, allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
      });
    }
  },
};
