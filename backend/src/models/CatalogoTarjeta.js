import { defineModel, DataTypes } from './_factory.js';

export function initCatalogoTarjeta(sequelize) {
  return defineModel(sequelize, 'CatalogoTarjeta', 'catalogo_tarjetas', {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    codigo: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    banco: { type: DataTypes.STRING(120), allowNull: false },
    marca: { type: DataTypes.STRING(30), allowNull: false },
    tipo: { type: DataTypes.ENUM('CREDITO'), allowNull: false },
    nombre: { type: DataTypes.STRING(160), allowNull: false },
    categoria: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Naturales' },
    moneda: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    imagen_url: { type: DataTypes.STRING(1000), allowNull: true },
    activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  });
}
