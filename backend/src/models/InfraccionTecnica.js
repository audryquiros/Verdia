import { defineModel, DataTypes } from './_factory.js';

export function initInfraccionTecnica(sequelize) {
  return defineModel(sequelize, 'InfraccionTecnica', 'infracciones_tecnicas', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    usuario_id: { type: DataTypes.BIGINT, allowNull: true },
    correo_hash: { type: DataTypes.STRING(64), allowNull: false },
    senal: { type: DataTypes.STRING(80), allowNull: false },
    intento_count: { type: DataTypes.INTEGER, allowNull: false },
    sancion: { type: DataTypes.STRING(40), allowNull: false },
    suspension_hasta: { type: DataTypes.DATE, allowNull: true },
  }, { updatedAt: false });
}
