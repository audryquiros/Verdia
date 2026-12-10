import { defineModel, DataTypes } from './_factory.js';

export function initPoliticaVersion(sequelize) {
  return defineModel(sequelize, 'PoliticaVersion', 'politica_versiones', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    politica_id: { type: DataTypes.BIGINT, allowNull: false },
    documento_version_id: { type: DataTypes.BIGINT, allowNull: true },
    version: { type: DataTypes.INTEGER, allowNull: false },
    contenido: { type: DataTypes.TEXT('medium'), allowNull: true },
    fecha_vigencia: { type: DataTypes.DATE, allowNull: true },
    estado: { type: DataTypes.STRING(30), allowNull: false },
  }, { updatedAt: false });
}
