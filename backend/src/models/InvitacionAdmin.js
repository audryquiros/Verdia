import { defineModel, DataTypes } from './_factory.js';

export function initInvitacionAdmin(sequelize) {
  return defineModel(sequelize, 'InvitacionAdmin', 'invitaciones_admin', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    email: { type: DataTypes.STRING(255), allowNull: false },
    rol_id: { type: DataTypes.BIGINT, allowNull: false },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    invitado_por_usuario_id: { type: DataTypes.BIGINT, allowNull: false },
    expira_at: { type: DataTypes.DATE, allowNull: false },
    aceptada_at: { type: DataTypes.DATE, allowNull: true },
    revocada_at: { type: DataTypes.DATE, allowNull: true },
  });
}
