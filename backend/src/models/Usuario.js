import { defineModel, DataTypes } from './_factory.js';

export function initUsuario(sequelize) {
  return defineModel(sequelize, 'Usuario', 'usuarios', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    rol_id: { type: DataTypes.BIGINT, allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false },
    password_hash: { type: DataTypes.STRING(255), allowNull: true },
    nombre: { type: DataTypes.STRING(120), allowNull: true },
    apellido: { type: DataTypes.STRING(120), allowNull: true },
    foto_url: { type: DataTypes.STRING(500), allowNull: true },
    preferencias: { type: DataTypes.JSON, allowNull: true },
    estado: { type: DataTypes.ENUM('ACTIVO','BLOQUEADO','ELIMINADO','CIERRE_PENDIENTE'), allowNull: false },
    email_verificado_at: { type: DataTypes.DATE, allowNull: true },
  });
}
