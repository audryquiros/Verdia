import { defineModel, DataTypes } from './_factory.js';

export function initRespaldoCierreCuenta(sequelize) {
  return defineModel(sequelize, 'RespaldoCierreCuenta', 'respaldos_cierre_cuenta', {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    usuario_id: { type: DataTypes.BIGINT, allowNull: false, unique: true },
    backup_cifrado: { type: DataTypes.BLOB('long'), allowNull: false },
    iv: { type: DataTypes.STRING(24), allowNull: false },
    auth_tag: { type: DataTypes.STRING(32), allowNull: false },
    expira_at: { type: DataTypes.DATE, allowNull: false },
  }, { updatedAt: false });
}
