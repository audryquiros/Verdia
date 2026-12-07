import { defineModel, DataTypes } from './_factory.js';

export function initIntegracionCorreo(sequelize) {
  return defineModel(sequelize, 'IntegracionCorreo', 'integraciones_correo', {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    usuario_id: { type: DataTypes.BIGINT, allowNull: false },
    proveedor: { type: DataTypes.ENUM('GMAIL', 'OUTLOOK'), allowNull: false },
    correo: { type: DataTypes.STRING(255), allowNull: false },
    tokens_cifrados: { type: DataTypes.BLOB('long'), allowNull: false },
    iv: { type: DataTypes.STRING(24), allowNull: false },
    auth_tag: { type: DataTypes.STRING(32), allowNull: false },
    remitentes_permitidos: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    mensajes_procesados: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    ultimo_analisis_at: { type: DataTypes.DATE, allowNull: true },
  }, { indexes: [{ unique: true, fields: ['usuario_id', 'proveedor'], name: 'uq_integracion_correo_usuario_proveedor' }] });
}
