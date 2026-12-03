'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());

    if (!tables.includes('catalogo_tarjetas')) {
      await queryInterface.createTable('catalogo_tarjetas', {
        id: { type: Sequelize.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        codigo: { type: Sequelize.STRING(120), allowNull: false, unique: true },
        banco: { type: Sequelize.STRING(120), allowNull: false },
        marca: { type: Sequelize.STRING(30), allowNull: false },
        tipo: { type: Sequelize.ENUM('DEBITO', 'CREDITO'), allowNull: false },
        nombre: { type: Sequelize.STRING(160), allowNull: false },
        moneda: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'CRC' },
        imagen_url: { type: Sequelize.STRING(1000), allowNull: true },
        activa: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
      });
    }

    const tarjetas = await queryInterface.describeTable('tarjetas');
    if (!tarjetas.catalogo_tarjeta_id) {
      await queryInterface.addColumn('tarjetas', 'catalogo_tarjeta_id', {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'catalogo_tarjetas', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }

    const indexes = await queryInterface.showIndex('tarjetas');
    if (!indexes.some((index) => index.name === 'idx_tarjetas_catalogo')) {
      await queryInterface.addIndex('tarjetas', ['catalogo_tarjeta_id'], { name: 'idx_tarjetas_catalogo' });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('tarjetas', 'idx_tarjetas_catalogo').catch(() => {});
    const tarjetas = await queryInterface.describeTable('tarjetas');
    if (tarjetas.catalogo_tarjeta_id) await queryInterface.removeColumn('tarjetas', 'catalogo_tarjeta_id');
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('catalogo_tarjetas')) await queryInterface.dropTable('catalogo_tarjetas');
  },
};
