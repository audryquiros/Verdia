'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const roles = [
      ['CRM_SUPPORT', 'Atiende casos y consulta perfiles básicos de personas.'],
      ['CRM_ANALYST', 'Consulta métricas agregadas del producto y de Vera.'],
      ['CRM_CONTENT', 'Administra documentos y conocimiento de Vera.'],
    ];
    for (const [name, description] of roles) {
      await queryInterface.sequelize.query(
        'INSERT INTO roles (organizacion_id, nombre, descripcion) SELECT NULL, ?, ? WHERE NOT EXISTS (SELECT 1 FROM roles WHERE organizacion_id IS NULL AND nombre = ?)',
        { replacements: [name, description, name] },
      );
    }

    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (!tables.includes('invitaciones_admin')) {
      await queryInterface.createTable('invitaciones_admin', {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true, allowNull: false },
        email: { type: Sequelize.STRING(255), allowNull: false },
        rol_id: { type: Sequelize.BIGINT, allowNull: false },
        token_hash: { type: Sequelize.STRING(64), allowNull: false, unique: true },
        invitado_por_usuario_id: { type: Sequelize.BIGINT, allowNull: false },
        expira_at: { type: Sequelize.DATE, allowNull: false },
        aceptada_at: { type: Sequelize.DATE, allowNull: true },
        revocada_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
      await queryInterface.addIndex('invitaciones_admin', ['email', 'aceptada_at', 'revocada_at'], { name: 'idx_admin_invites_email_state' });
      await queryInterface.addConstraint('invitaciones_admin', {
        fields: ['rol_id'], type: 'foreign key', name: 'fk_admin_invites_role',
        references: { table: 'roles', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT',
      });
      await queryInterface.addConstraint('invitaciones_admin', {
        fields: ['invitado_por_usuario_id'], type: 'foreign key', name: 'fk_admin_invites_inviter',
        references: { table: 'usuarios', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT',
      });
    }
  },

  async down(queryInterface) {
    const tables = (await queryInterface.showAllTables()).map((table) => String(table).toLowerCase());
    if (tables.includes('invitaciones_admin')) await queryInterface.dropTable('invitaciones_admin');
    await queryInterface.sequelize.query(
      "DELETE FROM roles WHERE organizacion_id IS NULL AND nombre IN ('CRM_SUPPORT','CRM_ANALYST','CRM_CONTENT') AND id NOT IN (SELECT rol_id FROM usuarios)",
    );
  },
};
