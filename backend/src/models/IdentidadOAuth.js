import { defineModel, DataTypes } from './_factory.js';

export function initIdentidadOAuth(sequelize) {
  return defineModel(sequelize, 'IdentidadOAuth', 'identidades_oauth', {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    usuario_id: { type: DataTypes.BIGINT, allowNull: false },
    proveedor: { type: DataTypes.ENUM('GOOGLE', 'MICROSOFT'), allowNull: false },
    subject: { type: DataTypes.STRING(255), allowNull: false },
    correo_proveedor: { type: DataTypes.STRING(255), allowNull: false },
  }, { indexes: [
    { unique: true, fields: ['proveedor', 'subject'], name: 'uq_identidad_oauth_proveedor_subject' },
    { unique: true, fields: ['usuario_id', 'proveedor'], name: 'uq_identidad_oauth_usuario_proveedor' },
  ] });
}
