import { defineModel, DataTypes } from './_factory.js';

export function initBloqueoTerminos(sequelize) {
  return defineModel(sequelize, 'BloqueoTerminos', 'bloqueos_terminos', {
    correo_hash: { type: DataTypes.STRING(64), primaryKey: true },
    motivo: { type: DataTypes.STRING(255), allowNull: false },
    creado_at: { type: DataTypes.DATE, allowNull: false },
  }, { timestamps: false });
}
