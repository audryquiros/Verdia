import { defineModel, DataTypes } from './_factory.js';

export function initMensaje(sequelize) {
  return defineModel(sequelize, 'Mensaje', 'mensajes', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    conversacion_id: { type: DataTypes.BIGINT, allowNull: false },
    rol: { type: DataTypes.ENUM('USUARIO','VERA','SISTEMA'), allowNull: false },
    contenido: { type: DataTypes.TEXT('medium'), allowNull: false },
    tokens: { type: DataTypes.INTEGER, allowNull: true },
  }, { updatedAt: false });
}
