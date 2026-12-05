import { defineModel, DataTypes } from './_factory.js';

export function initEstadoFinanciero(sequelize) {
  return defineModel(sequelize, 'EstadoFinanciero', 'estado_financiero', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    espacio_financiero_id: { type: DataTypes.BIGINT, allowNull: false, unique: true },
    datos: { type: DataTypes.JSON, allowNull: false },
  });
}
