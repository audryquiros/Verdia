import { defineModel, DataTypes } from './_factory.js';

export function initPasswordResetToken(sequelize) {
  return defineModel(sequelize, 'PasswordResetToken', 'password_reset_tokens', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    usuario_id: { type: DataTypes.BIGINT, allowNull: false },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expira_at: { type: DataTypes.DATE, allowNull: false },
    consumido_at: { type: DataTypes.DATE, allowNull: true },
  });
}
