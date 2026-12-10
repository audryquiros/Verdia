import { defineModel, DataTypes } from './_factory.js';

export function initMembresia(sequelize) {
  return defineModel(sequelize, 'Membresia', 'membresias', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    organizacion_id: { type: DataTypes.BIGINT, allowNull: false },
    usuario_id: { type: DataTypes.BIGINT, allowNull: false },
    rol_id: { type: DataTypes.BIGINT, allowNull: false },
    estado: { type: DataTypes.STRING(30), allowNull: false },
  }, { updatedAt: false });
}
